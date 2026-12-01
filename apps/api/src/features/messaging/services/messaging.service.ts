import { CLUB_ADMIN_ROLES, MESSAGING_STAFF_ROLES } from '@workspace/domain/roles';
import {
  ReadConversationSchema,
  type AnnouncementInput,
  type CallUpInput,
  type ConversationActionInput,
  type CreateConversationInput,
  type CreateTeamInput,
  type SendMessageInput,
  type SoftDeleteMessageInput,
} from '@workspace/contracts';
import {
  canMessage,
  isMinor,
  type MessagingRole,
  type MessagingUser,
  type MessagingRecipient,
} from '@workspace/messaging';
import {
  FirebaseMessagingRepository,
  SERVER_TIMESTAMP,
  type MessagingDocument,
  type MessagingRepository,
  type MessagingWrite,
} from '../repositories/messaging.repository.js';

export interface MessagingResult {
  status: number;
  body: unknown;
}

interface TeamRecord {
  id: string;
  name: string;
  clubId: string;
}

interface ContactCandidate {
  uid: string;
  clubId: string;
  name: string;
  role: MessagingRole;
  photoUrl?: string;
  dateOfBirth?: string;
  age?: number;
  accountClaimed: boolean;
}

const staffRoles = new Set<MessagingRole>(MESSAGING_STAFF_ROLES);
const clubAdminRoles = new Set<string>(CLUB_ADMIN_ROLES);

function response(body: unknown, status = 200): MessagingResult {
  return { status, body };
}

function error(status: number, message: string): MessagingResult {
  return response({ error: message }, status);
}

function isStaffRole(role: MessagingRole) {
  return staffRoles.has(role);
}

function isClubAdminRole(role: MessagingRole) {
  return clubAdminRoles.has(role);
}

function dateMillis(value: unknown): number {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') {
    return value.toMillis();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function normalizedType(type: unknown): 'direct' | 'team' | 'announcement' | 'request' {
  if (type === 'group' || type === 'team') return 'team';
  if (type === 'announcement') return 'announcement';
  if (type === 'request') return 'request';
  return 'direct';
}

function conversationTitle(data: FirebaseFirestore.DocumentData, uid: string): string {
  if (typeof data.title === 'string' && data.title) return data.title;
  if (typeof data.name === 'string' && data.name) return data.name;
  const memberIds: string[] = data.memberIds || data.participants || [];
  const otherId = memberIds.find((id) => id !== uid);
  const other = otherId ? data.participantInfo?.[otherId] : undefined;
  return other?.name || data.teamName || 'Conversation';
}

function asDocumentData(snapshot: MessagingDocument) {
  return snapshot.data;
}

export class MessagingService {
  constructor(private readonly repository: MessagingRepository = new FirebaseMessagingRepository()) {}

  private async authUid(authorization?: string): Promise<string | null> {
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : '';
    if (!token) return null;
    try {
      return await this.repository.verifyToken(token);
    } catch (verificationError) {
      console.warn(
        '[messaging] Firebase ID token verification failed:',
        verificationError instanceof Error ? verificationError.message : 'Unknown verification error',
      );
      return null;
    }
  }

  private async loadUser(uid: string): Promise<MessagingUser | null> {
    const [userSnapshot, athleteSnapshot] = await Promise.all([
      this.repository.get(`users/${uid}`),
      this.repository.get(`athletes/${uid}`),
    ]);
    if (!userSnapshot && !athleteSnapshot) return null;

    const user = userSnapshot?.data ?? {};
    const athlete = athleteSnapshot?.data ?? {};
    const memberships = await this.repository.query('club_members', [
      { field: 'userId', operator: '==', value: uid },
      { field: 'status', operator: '==', value: 'active' },
    ]);
    return {
      uid,
      role: (user.role || athlete.role || 'athlete') as MessagingRole,
      clubIds: memberships.map((member) => member.data.clubId).filter(Boolean),
      teamIds: memberships.flatMap((member) => [member.data.teamId, member.data.team].filter(Boolean)),
      dateOfBirth: athlete.dob || athlete.dateOfBirth || user.dateOfBirth,
      age: typeof athlete.age === 'number' ? athlete.age : typeof user.age === 'number' ? user.age : undefined,
      accountClaimed: Boolean(
        userSnapshot
        && user.accountClaimed !== false
        && athlete.accountClaimed !== false,
      ),
    };
  }

  private async getClubAdminIds(clubId: string): Promise<string[]> {
    const [members, club] = await Promise.all([
      this.repository.query('club_members', [
        { field: 'clubId', operator: '==', value: clubId },
        { field: 'status', operator: '==', value: 'active' },
      ]),
      this.repository.get(`clubs/${clubId}`),
    ]);
    const ids = members
      .filter((member) => staffRoles.has(member.data.role as MessagingRole) && ['club', 'admin'].includes(member.data.role))
      .map((member) => member.data.userId);
    const safeguardingUid = club?.data.safeguardingContactUid;
    if (safeguardingUid) ids.push(safeguardingUid);
    return [...new Set(ids)];
  }

  private async audit(action: string, actorId: string, data: Record<string, unknown> = {}) {
    await this.repository.add('auditLog', {
      action,
      actorId,
      createdAt: SERVER_TIMESTAMP,
      ...data,
    });
  }

  private async updateInbox(
    memberIds: string[],
    conversationId: string,
    title: string | Record<string, string>,
    type: string,
    preview: string,
    status: string,
    senderId: string,
  ) {
    const uniqueMemberIds = [...new Set(memberIds)];
    for (let start = 0; start < uniqueMemberIds.length; start += 450) {
      const writes: MessagingWrite[] = uniqueMemberIds.slice(start, start + 450).map((uid) => ({
        type: 'set',
        path: `userInbox/${uid}/items/${conversationId}`,
        data: {
          title: typeof title === 'string' ? title : title[uid] || 'Conversation',
          type,
          preview,
          lastMessageAt: SERVER_TIMESTAMP,
          unread: uid !== senderId,
          status,
        },
        merge: true,
      }));
      await this.repository.batch(writes);
    }
  }

  private async getDisplayName(uid: string): Promise<string> {
    const [user, athlete, scout, club] = await Promise.all([
      this.repository.get(`users/${uid}`),
      this.repository.get(`athletes/${uid}`),
      this.repository.get(`scouts/${uid}`),
      this.repository.get(`clubs/${uid}`),
    ]);
    const data = athlete?.data ?? scout?.data ?? club?.data ?? {};
    const account = user?.data ?? {};
    return data.name
      || data.clubName
      || [data.firstName, data.lastName].filter(Boolean).join(' ')
      || account.displayName
      || 'Conversation';
  }

  private async ensureTeamConversation(team: TeamRecord, clubName: string) {
    const members = await this.repository.query('club_members', [
      { field: 'clubId', operator: '==', value: team.clubId },
      { field: 'status', operator: '==', value: 'active' },
    ], { limit: 500 });
    const roster = members.filter((member) => {
      const data = member.data;
      const teamMatch = data.teamId === team.id || data.team === team.name || data.team === team.id;
      return teamMatch || isStaffRole(data.role as MessagingRole);
    });
    const memberIds = [...new Set(roster.map((member) => member.data.userId).filter(Boolean))];
    const conversationPath = `conversations/club_${team.clubId}_team_${encodeURIComponent(team.name)}`;
    const existing = await this.repository.get(conversationPath);
    const supervisorIds = await this.getClubAdminIds(team.clubId);
    const rosterHasMinor = roster.some((member) => member.data.role === 'athlete'
      && (member.data.age === undefined || member.data.age < 18));
    const data = {
      type: 'team',
      clubId: team.clubId,
      teamId: team.id,
      teamName: team.name,
      title: `${clubName} · ${team.name}`,
      name: `${clubName} · ${team.name}`,
      memberIds,
      supervisorIds,
      minorInvolved: rosterHasMinor,
      status: 'active',
      createdBy: existing?.data.createdBy || supervisorIds[0] || '',
      createdAt: existing?.data.createdAt || SERVER_TIMESTAMP,
      updatedAt: SERVER_TIMESTAMP,
      ...((existing?.data.lastMessage) ? {} : { lastMessagePreview: existing?.data.lastMessagePreview || '' }),
    };
    const existingData = existing?.data;
    const needsSync = !existing
      || existingData?.type !== data.type
      || existingData?.teamId !== data.teamId
      || existingData?.title !== data.title
      || JSON.stringify([...(existingData?.memberIds || [])].sort()) !== JSON.stringify([...memberIds].sort())
      || JSON.stringify([...(existingData?.supervisorIds || [])].sort()) !== JSON.stringify([...supervisorIds].sort());
    if (needsSync) await this.repository.set(conversationPath, data, true);
    return `club_${team.clubId}_team_${encodeURIComponent(team.name)}`;
  }

  async listTeams(authorization?: string): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');
    const user = await this.loadUser(uid);
    if (!user || user.clubIds.length === 0) return response({ items: [] });

    const membershipDocs = await this.repository.query('club_members', [
      { field: 'userId', operator: '==', value: uid },
      { field: 'status', operator: '==', value: 'active' },
    ]);
    const items: Array<TeamRecord & { conversationId: string }> = [];
    for (const clubId of user.clubIds) {
      const [club, teamSnapshot, members] = await Promise.all([
        this.repository.get(`clubs/${clubId}`),
        this.repository.query(`clubs/${clubId}/teams`),
        this.repository.query('club_members', [
          { field: 'clubId', operator: '==', value: clubId },
          { field: 'status', operator: '==', value: 'active' },
        ], { limit: 500 }),
      ]);
      const teamMap = new Map<string, TeamRecord>();
      teamSnapshot.forEach((team) => {
        const name = team.data.name;
        if (typeof name === 'string' && name.trim()) {
          teamMap.set(team.id, { id: team.id, name: name.trim(), clubId });
        }
      });
      members.forEach((member) => {
        const name = typeof member.data.team === 'string' ? member.data.team.trim() : '';
        if (name && ![...teamMap.values()].some((team) => team.name.toLowerCase() === name.toLowerCase())) {
          teamMap.set(encodeURIComponent(name.toLowerCase()), {
            id: encodeURIComponent(name.toLowerCase()),
            name,
            clubId,
          });
        }
      });

      const ownMembership = membershipDocs.find((membership) => membership.data.clubId === clubId)?.data;
      for (const team of teamMap.values()) {
        const hasTeamAccess = isStaffRole(user.role)
          || user.role === 'scout'
          || ownMembership?.teamId === team.id
          || ownMembership?.team === team.name
          || ownMembership?.team === team.id;
        if (!hasTeamAccess) continue;
        const conversationId = await this.ensureTeamConversation(team, club?.data.clubName || 'Club');
        items.push({ ...team, conversationId });
      }
    }
    return response({ items });
  }

  async createTeam(authorization: string | undefined, input: CreateTeamInput): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');
    const user = await this.loadUser(uid);
    if (!user || !['club', 'admin'].includes(user.role) || !user.clubIds.includes(input.clubId)) {
      return error(403, 'Only club admins can create a team for their club.');
    }
    const teamId = encodeURIComponent(input.name.toLowerCase());
    const teamPath = `clubs/${input.clubId}/teams/${teamId}`;
    if (await this.repository.get(teamPath)) return error(409, 'A team with this name already exists.');
    await this.repository.create(teamPath, {
      name: input.name,
      createdBy: uid,
      createdAt: SERVER_TIMESTAMP,
      updatedAt: SERVER_TIMESTAMP,
    });
    const club = await this.repository.get(`clubs/${input.clubId}`);
    const conversationId = await this.ensureTeamConversation(
      { id: teamId, name: input.name, clubId: input.clubId },
      club?.data.clubName || 'Club',
    );
    return response({ teamId, conversationId }, 201);
  }

  async listConversations(authorization?: string): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');

    const [modern, legacy, supervised, inboxSnapshot] = await Promise.all([
      this.repository.query('conversations', [{ field: 'memberIds', operator: 'array-contains', value: uid }], { limit: 200 }),
      this.repository.query('conversations', [{ field: 'participants', operator: 'array-contains', value: uid }], { limit: 200 }),
      this.repository.query('conversations', [{ field: 'supervisorIds', operator: 'array-contains', value: uid }], { limit: 200 }),
      this.repository.query(`userInbox/${uid}/items`),
    ]);
    const userMembership = await this.loadUser(uid);
    if (!userMembership) return error(403, 'Account profile not found.');
    const docs = new Map<string, MessagingDocument>();
    [...modern, ...legacy, ...supervised].forEach((conversation) => docs.set(conversation.id, conversation));
    const inboxItems = new Map(inboxSnapshot.map((item) => [item.id, item.data]));

    const items = [...docs.values()].flatMap((snapshot) => {
      const data = asDocumentData(snapshot);
      const memberIds: string[] = data.memberIds || data.participants || [];
      const supervisedAccess = (data.supervisorIds || []).includes(uid);
      if (!memberIds.includes(uid) && !supervisedAccess) return [];
      const membership = userMembership.clubIds.includes(data.clubId)
        || supervisedAccess;
      if (data.clubId && !membership) return [];
      const lastMessageAt = data.lastMessageAt || data.updatedAt || data.createdAt || null;
      const senderId = data.lastSenderId;
      const lastReadAt = data.lastReadAt?.[uid];
      const inbox = inboxItems.get(snapshot.id);
      const unread = typeof inbox?.unread === 'boolean'
        ? inbox.unread
        : Boolean(senderId && senderId !== uid && dateMillis(lastMessageAt) > dateMillis(lastReadAt));
      return [{
        id: snapshot.id,
        title: inbox?.title || conversationTitle(data, uid),
        type: normalizedType(data.type),
        preview: inbox?.preview || data.lastMessagePreview || data.lastMessage || '',
        lastMessageAt,
        unread,
        status: data.status || inbox?.status || 'active',
      }];
    }).sort((a, b) => dateMillis(b.lastMessageAt) - dateMillis(a.lastMessageAt));

    return response({ items, currentUser: { role: userMembership.role, clubIds: userMembership.clubIds } });
  }

  async getConversation(authorization: string | undefined, conversationId: string): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');
    const snapshot = await this.repository.get(`conversations/${conversationId}`);
    if (!snapshot) return error(404, 'Conversation not found.');
    const conversation = snapshot.data;
    const memberIds: string[] = conversation.memberIds || conversation.participants || [];
    if (!memberIds.includes(uid)
      && !(conversation.supervisorIds || []).includes(uid)) {
      return error(403, 'You cannot access this conversation.');
    }
    const member = await this.loadUser(uid);
    if (conversation.clubId && (!member || !member.clubIds.includes(conversation.clubId))
      && !(conversation.supervisorIds || []).includes(uid)) {
      return error(403, 'You are no longer a member of this club.');
    }
    const [createdAtMessages, legacyMessages] = await Promise.all([
      this.repository.query(`conversations/${conversationId}/messages`, [], {
        orderBy: { field: 'createdAt', direction: 'desc' },
        limit: 50,
      }),
      this.repository.query(`conversations/${conversationId}/messages`, [], {
        orderBy: { field: 'timestamp', direction: 'desc' },
        limit: 50,
      }),
    ]);
    const messages = new Map<string, Record<string, unknown>>();
    [...createdAtMessages, ...legacyMessages].forEach((message) => {
      const data = message.data;
      messages.set(message.id, {
        id: message.id,
        senderId: data.senderId,
        text: data.text || data.content || '',
        createdAt: data.createdAt || data.timestamp || null,
        deleted: data.deleted === true || data.isDeleted === true,
      });
    });
    const normalizedMessages = [...messages.values()]
      .sort((a, b) => dateMillis(a.createdAt) - dateMillis(b.createdAt))
      .slice(-50);
    return response({
      conversation: {
        id: snapshot.id,
        type: normalizedType(conversation.type),
        status: conversation.status || 'active',
        title: conversationTitle(conversation, uid),
        minorInvolved: conversation.minorInvolved === true,
        requesterId: conversation.requesterId,
        recipientId: conversation.recipientId,
        memberIds: conversation.memberIds || conversation.participants || [],
      },
      messages: normalizedMessages,
    });
  }

  async markConversationRead(authorization: string | undefined, body: unknown): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');
    const parsed = ReadConversationSchema.safeParse(body);
    if (!parsed.success) return error(400, 'Conversation ID is required.');
    const { conversationId } = parsed.data;
    const snapshot = await this.repository.get(`conversations/${conversationId}`);
    if (!snapshot) return error(404, 'Conversation not found.');
    const data = snapshot.data;
    const memberIds: string[] = data.memberIds || data.participants || [];
    if (!memberIds.includes(uid) && !(data.supervisorIds || []).includes(uid)) {
      return error(403, 'You cannot access this conversation.');
    }
    const member = await this.loadUser(uid);
    if (data.clubId && (!member || !member.clubIds.includes(data.clubId))
      && !(data.supervisorIds || []).includes(uid)) {
      return error(403, 'You are no longer a member of this club.');
    }
    const writes: MessagingWrite[] = [{
      type: 'set',
      path: `userInbox/${uid}/items/${conversationId}`,
      data: { unread: false },
      merge: true,
    }];
    if ((data.memberIds || data.participants || []).includes(uid)) {
      writes.push({
        type: 'update',
        path: `conversations/${conversationId}`,
        data: { [`lastReadAt.${uid}`]: new Date().toISOString() },
      });
    }
    await this.repository.batch(writes);
    return response({ ok: true });
  }

  async listContacts(authorization?: string): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');
    const sender = await this.loadUser(uid);
    if (!sender) return error(403, 'Account profile not found.');

    let candidates: ContactCandidate[] = [];
    if (isStaffRole(sender.role) || sender.role === 'athlete') {
      if (sender.clubIds.length === 0) return response({ items: [] });
      const memberships = await this.repository.query('club_members', [
        { field: 'clubId', operator: 'in', value: sender.clubIds.slice(0, 10) },
        { field: 'status', operator: '==', value: 'active' },
      ], { limit: 150 });
      const members = new Map<string, { uid: string; clubId: string; role: MessagingRole }>();
      memberships.forEach((member) => {
        const data = member.data;
        if (data.userId && data.clubId && data.userId !== uid) {
          members.set(data.userId, { uid: data.userId, clubId: data.clubId, role: data.role || 'athlete' });
        }
      });
      candidates = await Promise.all([...members.values()].map(async (member) => {
        const [user, athlete, scout] = await Promise.all([
          this.repository.get(`users/${member.uid}`),
          this.repository.get(`athletes/${member.uid}`),
          this.repository.get(`scouts/${member.uid}`),
        ]);
        const userData = user?.data ?? {};
        const profile = athlete?.data ?? scout?.data ?? {};
        const role = (userData.role || member.role) as MessagingRole;
        return {
          uid: member.uid,
          clubId: member.clubId,
          role,
          name: profile.name || [profile.firstName, profile.lastName].filter(Boolean).join(' ') || userData.displayName || 'Member',
          photoUrl: profile.photoUrl || userData.photoUrl,
          dateOfBirth: profile.dob || profile.dateOfBirth || userData.dateOfBirth,
          age: typeof profile.age === 'number' ? profile.age : undefined,
          accountClaimed: Boolean(user && userData.accountClaimed !== false),
        };
      }));
    } else if (sender.role === 'scout') {
      const athletes = await this.repository.query('athletes', [], { limit: 200 });
      candidates = await Promise.all(athletes.map(async (athlete) => {
        const data = athlete.data;
        const userId = data.uid || athlete.id;
        const user = await this.repository.get(`users/${userId}`);
        const userData = user?.data ?? {};
        return {
          uid: userId,
          clubId: data.affiliatedClubId || 'unaffiliated',
          role: 'athlete' as const,
          name: [data.firstName, data.lastName].filter(Boolean).join(' ') || 'Athlete',
          photoUrl: data.photoUrl,
          dateOfBirth: data.dob || data.dateOfBirth,
          age: typeof data.age === 'number' ? data.age : undefined,
          accountClaimed: Boolean(user && userData.accountClaimed !== false),
        };
      })).then((items) => items.filter((candidate) => candidate.uid !== uid));
    }

    const people = candidates.map((candidate) => {
      const target: MessagingRecipient = {
        uid: candidate.uid,
        role: candidate.role,
        clubIds: [candidate.clubId],
        dateOfBirth: candidate.dateOfBirth,
        age: candidate.age,
        accountClaimed: candidate.accountClaimed,
        ...(candidate.accountClaimed ? {} : { unclaimedOrInvited: true }),
      };
      const permission = canMessage(sender, target, { clubId: candidate.clubId, conversationType: 'direct' });
      return { ...candidate, allowed: permission.allowed, mode: permission.mode, reason: permission.reason };
    });
    return response({ items: people });
  }

  async createConversation(authorization: string | undefined, input: CreateConversationInput): Promise<MessagingResult> {
    const senderId = await this.authUid(authorization);
    if (!senderId) return error(401, 'Unauthorized');

    const { recipientId, clubId, teamId, type, text } = input;
    if (type === 'request' && (!recipientId || !text)) {
      return error(400, 'A recipient and introductory message are required.');
    }
    if (type === 'direct' && !recipientId) return error(400, 'A recipient is required.');
    if (type === 'team' && !teamId) return error(400, 'A team is required.');

    const sender = await this.loadUser(senderId);
    if (!sender) return error(403, 'Account profile not found.');
    if ((type === 'team' || type === 'announcement') && !isStaffRole(sender.role)) {
      return error(403, 'Only club staff can create this conversation.');
    }

    let recipient: MessagingRecipient | null = null;
    if (recipientId) {
      recipient = await this.loadUser(recipientId);
      if (!recipient) return error(404, 'Recipient not found.');
    }
    if (type === 'announcement') {
      if (!isStaffRole(sender.role)) return error(403, 'Only staff can create announcements.');
      if (!sender.clubIds.includes(clubId)) return error(403, 'You are not in this club.');
    }
    if (recipient) {
      const permission = canMessage(sender, recipient, { clubId, teamId, conversationType: type });
      if (!permission.allowed) return error(403, permission.reason);
    }

    if (type === 'request') {
      const dailyLimit = Math.max(1, Number(process.env.SCOUT_REQUESTS_PER_DAY || 5));
      const dayStart = new Date();
      dayStart.setUTCHours(0, 0, 0, 0);
      const withinLimit = await this.repository.updateDailyRequestCount(
        senderId,
        dayStart.toISOString().slice(0, 10),
        dailyLimit,
      );
      if (!withinLimit) {
        return error(429, `You can send up to ${dailyLimit} new message requests per day.`);
      }
    }

    if (recipient && type === 'direct') {
      const [modern, legacy] = await Promise.all([
        this.repository.query('conversations', [
          { field: 'memberIds', operator: 'array-contains', value: senderId },
        ], { limit: 200 }),
        this.repository.query('conversations', [
          { field: 'participants', operator: 'array-contains', value: senderId },
        ], { limit: 200 }),
      ]);
      const existing = [...modern, ...legacy].find((item) => {
        const data = item.data;
        const ids: string[] = data.memberIds || data.participants || [];
        return ids.includes(recipientId!) && ['direct', 'group'].includes(data.type)
          && (data.status || 'active') === 'active';
      });
      if (existing) return response({ conversationId: existing.id });
    }

    if (sender.role !== 'scout' && !sender.clubIds.includes(clubId)) {
      return error(403, 'You are not in this club.');
    }

    const memberIds: string[] = recipient
      ? [...new Set([senderId, recipientId!])]
      : type === 'team' ? [] : [senderId];
    if (type === 'team') {
      const roster = await this.repository.query('club_members', [
        { field: 'clubId', operator: '==', value: clubId },
        { field: 'status', operator: '==', value: 'active' },
      ], { limit: 500 });
      const rosterIds = roster
        .filter((member) => {
          const data = member.data;
          return data.teamId === teamId || data.team === teamId || ['club', 'admin'].includes(data.role);
        })
        .map((member) => member.data.userId)
        .filter(Boolean);
      memberIds.splice(0, memberIds.length, ...new Set([senderId, ...rosterIds]));
    }
    const supervisorIds = type === 'team' || (recipient && isMinor(recipient))
      ? await this.getClubAdminIds(clubId)
      : [];
    const minorInvolved = recipient ? isMinor(sender) || isMinor(recipient) : false;
    const title = type === 'team'
      ? (await this.repository.get(`clubs/${clubId}/teams/${teamId}`))?.data.name || teamId
      : recipientId ? await this.getDisplayName(recipientId) : 'Club announcement';
    const conversationData: Record<string, unknown> = {
      type,
      clubId,
      ...(teamId ? { teamId } : {}),
      memberIds,
      supervisorIds,
      minorInvolved,
      status: type === 'request' ? 'pending' : 'active',
      createdBy: senderId,
      title,
      createdAt: SERVER_TIMESTAMP,
      lastMessageAt: SERVER_TIMESTAMP,
      lastMessagePreview: text || '',
    };
    if (recipientId) {
      conversationData.recipientId = recipientId;
      if (type === 'request') conversationData.requesterId = senderId;
    }
    const conversationId = await this.repository.add('conversations', conversationData);

    if (type === 'request' && text) {
      await this.repository.add(`conversations/${conversationId}/messages`, {
        senderId,
        text,
        createdAt: SERVER_TIMESTAMP,
      });
    }
    await this.updateInbox(
      memberIds,
      conversationId,
      recipientId ? {
        [senderId]: await this.getDisplayName(recipientId),
        [recipientId]: await this.getDisplayName(senderId),
      } : title,
      type,
      text || '',
      type === 'request' ? 'pending' : 'active',
      senderId,
    );
    await this.audit('conversation_created', senderId, { conversationId, clubId, type });
    return response({ conversationId }, 201);
  }

  async sendMessage(authorization: string | undefined, input: SendMessageInput): Promise<MessagingResult> {
    const senderId = await this.authUid(authorization);
    if (!senderId) return error(401, 'Unauthorized');

    const { conversationId, text } = input;
    const conversationSnapshot = await this.repository.get(`conversations/${conversationId}`);
    if (!conversationSnapshot) return error(404, 'Conversation not found.');
    const conversation = conversationSnapshot.data;
    const memberIds: string[] = conversation.memberIds || conversation.participants || [];
    if (!memberIds.includes(senderId)) return error(403, 'You are not a member of this conversation.');
    const sender = await this.loadUser(senderId);
    if (conversation.clubId && (!sender || !sender.clubIds.includes(conversation.clubId))
      && !(conversation.supervisorIds || []).includes(senderId)) {
      return error(403, 'You are no longer a member of this club.');
    }
    if (conversation.type === 'announcement' && (!sender || !isClubAdminRole(sender.role))) {
      return error(403, 'Only club admins can post announcements.');
    }
    const status = conversation.status || 'active';
    if (status === 'pending') {
      if (conversation.requesterId !== senderId) return error(403, 'Waiting for a reply.');
      const existing = await this.repository.query(`conversations/${conversationId}/messages`, [], { limit: 1 });
      if (existing.length > 0) return error(403, 'The introductory request has already been sent.');
    }
    if (!['active', 'pending'].includes(status)) return error(403, 'This conversation is not active.');

    const now = new Date().toISOString();
    await this.repository.add(`conversations/${conversationId}/messages`, {
      senderId,
      senderName: sender ? await this.getDisplayName(senderId) : 'Member',
      text,
      content: text,
      timestamp: now,
      createdAt: SERVER_TIMESTAMP,
    });
    await this.repository.update(`conversations/${conversationId}`, {
      lastMessageAt: SERVER_TIMESTAMP,
      lastMessage: text,
      lastSenderId: senderId,
      lastMessagePreview: text,
    });
    await this.updateInbox(
      memberIds,
      conversationId,
      Object.fromEntries(memberIds.map((uid) => [uid, conversationTitle(conversation, uid)])),
      normalizedType(conversation.type),
      text,
      status,
      senderId,
    );
    return response({ ok: true }, 201);
  }

  async respondToRequest(authorization: string | undefined, input: ConversationActionInput): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');

    const { conversationId, action, reportReason } = input;
    const path = `conversations/${conversationId}`;
    const snapshot = await this.repository.get(path);
    if (!snapshot) return error(404, 'Conversation not found.');
    const conversation = snapshot.data;
    if (conversation.type !== 'request' || conversation.recipientId !== uid) {
      return error(403, 'Only the request recipient can perform this action.');
    }

    if (action === 'accept') {
      await this.repository.update(path, { type: 'direct', status: 'active', requesterId: null, recipientId: null });
    } else {
      await this.repository.update(path, { status: action === 'block' ? 'blocked' : 'declined' });
    }
    if (action === 'block') {
      await this.repository.set(`blocks/${uid}/blocked/${conversation.requesterId}`, {
        blockedUid: conversation.requesterId,
        blockedAt: SERVER_TIMESTAMP,
      });
    }
    if (action === 'block' || reportReason) {
      await this.repository.add('reports', {
        reporterId: uid,
        conversationId,
        reason: reportReason || 'User blocked',
        createdAt: SERVER_TIMESTAMP,
      });
    }
    await this.audit(`request_${action}`, uid, { conversationId });
    return response({ ok: true });
  }

  async deleteMessage(authorization: string | undefined, input: SoftDeleteMessageInput): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');
    const conversationPath = `conversations/${input.conversationId}`;
    const conversation = await this.repository.get(conversationPath);
    if (!conversation) return error(404, 'Conversation not found.');
    const staff = await this.loadUser(uid);
    if (!staff || !isStaffRole(staff.role)) return error(403, 'Only staff can delete messages.');
    if (!staff.clubIds.includes(conversation.data.clubId)) return error(403, 'You are not in this club.');
    await this.repository.update(`${conversationPath}/messages/${input.messageId}`, {
      deleted: true,
      deletedBy: uid,
      deletedAt: SERVER_TIMESTAMP,
    });
    await this.audit('message_deleted', uid, { conversationId: input.conversationId, messageId: input.messageId });
    return response({ ok: true });
  }

  async createAnnouncement(authorization: string | undefined, body: AnnouncementInput): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');
    const staff = await this.loadUser(uid);
    if (!staff || !isClubAdminRole(staff.role)) return error(403, 'Only club admins can create announcements.');
    if (!staff.clubIds.includes(body.clubId)) return error(403, 'You are not in this club.');

    let memberIds: string[] = body.userIds ?? [];
    if (body.audience === 'club') {
      const members = await this.repository.query('club_members', [
        { field: 'clubId', operator: '==', value: body.clubId },
        { field: 'status', operator: '==', value: 'active' },
      ]);
      memberIds = members.map((member) => member.data.userId);
    } else if (body.audience === 'team') {
      const members = await this.repository.query('club_members', [
        { field: 'clubId', operator: '==', value: body.clubId },
        { field: 'teamId', operator: '==', value: body.teamId },
        { field: 'status', operator: '==', value: 'active' },
      ]);
      memberIds = members.map((member) => member.data.userId);
    }
    memberIds = [...new Set([uid, ...memberIds])];

    const conversationId = await this.repository.add('conversations', {
      type: 'announcement',
      clubId: body.clubId,
      ...(body.teamId ? { teamId: body.teamId } : {}),
      memberIds,
      supervisorIds: await this.getClubAdminIds(body.clubId),
      minorInvolved: false,
      status: 'active',
      createdBy: uid,
      createdAt: SERVER_TIMESTAMP,
      lastMessageAt: SERVER_TIMESTAMP,
      lastMessagePreview: body.text,
    });
    await this.repository.add(`conversations/${conversationId}/messages`, {
      senderId: uid,
      text: body.text,
      createdAt: SERVER_TIMESTAMP,
    });
    await this.updateInbox(
      memberIds,
      conversationId,
      body.teamId ? 'Team announcement' : 'Club announcement',
      'announcement',
      body.text,
      'active',
      uid,
    );
    await this.audit('announcement_created', uid, {
      conversationId,
      clubId: body.clubId,
      source: body.source,
      sourceId: body.sourceId,
    });
    return response({ conversationId }, 201);
  }

  async sendCallUp(authorization: string | undefined, body: CallUpInput): Promise<MessagingResult> {
    const uid = await this.authUid(authorization);
    if (!uid) return error(401, 'Unauthorized');
    const staff = await this.loadUser(uid);
    if (!staff || !isStaffRole(staff.role)) return error(403, 'Only staff can send call-ups.');

    const fixture = await this.repository.get(`matches/${body.fixtureId}`);
    const clubId = fixture?.data.clubId;
    if (!clubId || !staff.clubIds.includes(clubId)) return error(403, 'Invalid fixture or club access.');

    const memberIds = [...new Set([uid, ...body.userIds])];
    const conversationId = await this.repository.add('conversations', {
      type: 'announcement',
      clubId,
      memberIds,
      supervisorIds: await this.getClubAdminIds(clubId),
      minorInvolved: false,
      status: 'active',
      createdBy: uid,
      createdAt: SERVER_TIMESTAMP,
      lastMessageAt: SERVER_TIMESTAMP,
      lastMessagePreview: body.text,
    });
    await this.repository.add(`conversations/${conversationId}/messages`, {
      senderId: uid,
      text: body.text,
      createdAt: SERVER_TIMESTAMP,
    });
    await this.updateInbox(memberIds, conversationId, 'Match call-up', 'announcement', body.text, 'active', uid);
    await this.audit('lineup_call_up', uid, { conversationId, fixtureId: body.fixtureId });
    return response({ conversationId }, 201);
  }
}
