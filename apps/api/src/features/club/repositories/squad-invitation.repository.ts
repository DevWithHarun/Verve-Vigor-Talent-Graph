import type { SquadInvitation } from '@workspace/contracts';
import { firebaseAdmin } from '../../../integrations/firebase-admin/admin.js';
import { normalizePhone } from '../../../integrations/sms/bulksms.js';

export interface VerifiedInvitationAdmin {
  uid: string;
  name?: string;
  email?: string;
}

export interface InvitationContext {
  clubName: string;
  adminName: string;
}

export interface PersistedInvitation {
  inviteId: string;
  inviteUrl: string;
}

export interface SquadInvitationRepository {
  verifyAdminToken(token: string): Promise<VerifiedInvitationAdmin>;
  isActiveClubAdmin(uid: string, clubId: string): Promise<boolean>;
  getInvitationContext(clubId: string, admin: VerifiedInvitationAdmin): Promise<InvitationContext>;
  createInvitation(
    invitation: SquadInvitation,
    admin: VerifiedInvitationAdmin,
    context: InvitationContext,
    publicAppUrl: string,
    createdAt: string,
  ): Promise<PersistedInvitation>;
  updateSmsStatus(inviteId: string, status: 'sent' | 'failed', sentAt?: string): Promise<void>;
}

export class FirebaseSquadInvitationRepository implements SquadInvitationRepository {
  async verifyAdminToken(token: string) {
    const decodedToken = await firebaseAdmin.auth().verifyIdToken(token);
    return {
      uid: decodedToken.uid,
      name: decodedToken.name,
      email: decodedToken.email,
    };
  }

  async isActiveClubAdmin(uid: string, clubId: string) {
    const membershipSnapshot = await firebaseAdmin.firestore().collection('club_members')
      .where('userId', '==', uid)
      .where('clubId', '==', clubId)
      .where('status', '==', 'active')
      .get();

    return membershipSnapshot.docs.some((member) => {
      const role = member.data().role;
      return role === 'admin' || role === 'club';
    });
  }

  async getInvitationContext(clubId: string, admin: VerifiedInvitationAdmin) {
    const firestore = firebaseAdmin.firestore();
    const [clubSnapshot, adminSnapshot] = await Promise.all([
      firestore.doc(`clubs/${clubId}`).get(),
      firestore.doc(`users/${admin.uid}`).get(),
    ]);

    return {
      clubName: clubSnapshot.data()?.clubName || 'Your club',
      adminName: adminSnapshot.data()?.displayName
        || admin.name
        || admin.email
        || 'Club Admin',
    };
  }

  async createInvitation(
    invitation: SquadInvitation,
    admin: VerifiedInvitationAdmin,
    context: InvitationContext,
    publicAppUrl: string,
    createdAt: string,
  ) {
    const firestore = firebaseAdmin.firestore();
    const inviteRef = firestore.collection('squad_invites').doc();
    const ghostRef = firestore.collection('ghost_players').doc();
    const inviteUrl = new URL(`/join/squad/${inviteRef.id}`, publicAppUrl).toString();

    const batch = firestore.batch();
    batch.set(inviteRef, {
      playerName: invitation.playerName,
      position: invitation.position,
      age: invitation.age,
      phone: normalizePhone(invitation.phone),
      guardianPhone: invitation.guardianPhone ? normalizePhone(invitation.guardianPhone) : null,
      email: invitation.email || null,
      teamName: invitation.teamName,
      clubId: invitation.clubId,
      clubName: context.clubName,
      coachId: admin.uid,
      coachName: context.adminName,
      ghostPlayerId: ghostRef.id,
      inviteUrl,
      status: 'pending',
      smsStatus: 'sending',
      createdAt,
    });
    batch.set(ghostRef, {
      id: ghostRef.id,
      name: invitation.playerName,
      position: invitation.position,
      age: invitation.age,
      phone: normalizePhone(invitation.phone),
      guardianPhone: invitation.guardianPhone ? normalizePhone(invitation.guardianPhone) : null,
      email: invitation.email || null,
      team: invitation.teamName,
      clubId: invitation.clubId,
      clubName: context.clubName,
      coachId: admin.uid,
      coachName: context.adminName,
      matchStats: [],
      claimed: false,
      invited: true,
      squadInviteId: inviteRef.id,
      createdAt,
    });
    await batch.commit();

    return { inviteId: inviteRef.id, inviteUrl };
  }

  async updateSmsStatus(inviteId: string, status: 'sent' | 'failed', sentAt?: string) {
    await firebaseAdmin.firestore().doc(`squad_invites/${inviteId}`).update({
      smsStatus: status,
      ...(sentAt ? { smsSentAt: sentAt } : {}),
    });
  }
}
