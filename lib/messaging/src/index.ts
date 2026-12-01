import { MESSAGING_STAFF_ROLES } from '@workspace/domain/roles';
import type { MessagingRole } from '@workspace/domain/roles';

export type { MessagingRole } from '@workspace/domain/roles';

export const RETENTION_DAYS: number | null = null;
export const MAX_MESSAGE_LENGTH = 2_000;
export const MAX_SCOUT_REQUEST_LENGTH = 500;

export const MESSAGING_FEATURE_FLAGS = {
  newMessagingModule: 'VITE_FEATURE_NEW_MESSAGING',
} as const;

export const MESSAGING_SECURITY_COPY = {
  transitAndAtRest: 'Encrypted in transit and at rest',
  noEndToEndEncryption: 'Not end-to-end encrypted. Talent Graph can access a conversation only to act on a report.',
  minorBanner: 'Under-18 chat. The club admin can see this conversation for safeguarding.',
  announcement: 'Only staff can post announcements.',
  requestRecipient: "Message request. You can read this, but they can't send more until you accept.",
  requestSender: 'Waiting for a reply. You can send more once they accept.',
  minorSupervision: "The club admin can see this chat. Adults outside the club can't start one.",
  emptyList: 'No conversations here yet. Tap New to start one.',
} as const;

const messagingStaffRoleSet: ReadonlySet<string> = new Set(MESSAGING_STAFF_ROLES);

export interface MessagingUser {
  uid: string;
  role: MessagingRole;
  clubIds: string[];
  teamIds?: string[];
  dateOfBirth?: string;
  age?: number;
  accountClaimed?: boolean;
}

export interface MessagingRecipient extends MessagingUser {
  unclaimedOrInvited?: boolean;
}

export interface MessageContext {
  clubId: string;
  teamId?: string;
  conversationType?: 'direct' | 'team' | 'announcement' | 'request';
}

export interface PermissionResult {
  allowed: boolean;
  mode: 'direct' | 'request' | 'denied';
  supervised: boolean;
  reason: string;
}

export function isMinor(user: MessagingUser): boolean {
  if (user.dateOfBirth) {
    const birth = new Date(`${user.dateOfBirth}T00:00:00Z`);
    if (!Number.isNaN(birth.getTime())) {
      const today = new Date();
      let age = today.getUTCFullYear() - birth.getUTCFullYear();
      const month = today.getUTCMonth() - birth.getUTCMonth();
      if (month < 0 || (month === 0 && today.getUTCDate() < birth.getUTCDate())) age -= 1;
      return age < 18;
    }
  }

  if (typeof user.age === 'number' && Number.isFinite(user.age)) {
    return user.age < 18;
  }

  return true;
}

export function canMessage(
  sender: MessagingUser,
  recipient: MessagingRecipient,
  context: MessageContext,
): PermissionResult {
  if (!sender.accountClaimed && sender.accountClaimed !== undefined) {
    return { allowed: false, mode: 'denied', supervised: false, reason: 'The sender account is not active.' };
  }
  if (recipient.unclaimedOrInvited || recipient.accountClaimed === false) {
    return { allowed: false, mode: 'denied', supervised: false, reason: 'This player has not claimed an account yet.' };
  }

  const senderStaff = messagingStaffRoleSet.has(sender.role);
  const recipientStaff = messagingStaffRoleSet.has(recipient.role);
  const senderMinor = isMinor(sender);
  const recipientMinor = isMinor(recipient);

  if (sender.role === 'scout') {
    if (recipientMinor) {
      return { allowed: false, mode: 'denied', supervised: false, reason: 'Under 18. Contact the club instead.' };
    }
    if (recipient.role !== 'athlete') {
      return { allowed: false, mode: 'denied', supervised: false, reason: 'Scouts can send a request only to athletes.' };
    }
    return {
      allowed: true,
      mode: 'request',
      supervised: false,
      reason: 'The athlete must accept before a direct conversation can continue.',
    };
  }

  if (senderMinor) {
    if (recipient.role === 'athlete' && recipient.uid !== sender.uid) {
      return { allowed: false, mode: 'denied', supervised: false, reason: 'Use the U-17 room. Private chats between under-18s are off.' };
    }

    if (recipientStaff) {
      const sameClub = sender.clubIds.includes(context.clubId) && recipient.clubIds.includes(context.clubId);
      if (sameClub) {
        return { allowed: true, mode: 'direct', supervised: true, reason: MESSAGING_SECURITY_COPY.minorBanner };
      }
      return { allowed: false, mode: 'denied', supervised: false, reason: "This staff member isn't in your club." };
    }

    return { allowed: false, mode: 'denied', supervised: false, reason: 'Under-18 users can only contact staff or use a team room in their club.' };
  }

  if (senderStaff) {
    if (!sender.clubIds.includes(context.clubId)) {
      return { allowed: false, mode: 'denied', supervised: false, reason: 'You are not a member of this club.' };
    }
    if (recipientStaff || recipient.role === 'athlete') {
      if (recipient.role === 'athlete' || recipientStaff) {
        const recipientInClub = recipient.clubIds.length === 0
          ? recipientStaff
          : recipient.clubIds.includes(context.clubId);
        if (recipientInClub) {
          return {
            allowed: true,
            mode: 'direct',
            supervised: recipientMinor,
            reason: recipientMinor ? MESSAGING_SECURITY_COPY.minorBanner : 'Messaging allowed.',
          };
        }
      }
    }
    return { allowed: false, mode: 'denied', supervised: false, reason: 'You can only message staff and athletes in your own club.' };
  }

  if (sender.role === 'athlete') {
    if (recipientStaff) {
      const sameClub = sender.clubIds.includes(context.clubId) && recipient.clubIds.includes(context.clubId);
      if (sameClub) {
        return {
          allowed: true,
          mode: 'direct',
          supervised: senderMinor || recipientMinor,
          reason: senderMinor || recipientMinor ? MESSAGING_SECURITY_COPY.minorBanner : 'Messaging allowed.',
        };
      }
    }
    if (recipient.role === 'athlete') {
      if (recipientMinor || senderMinor) {
        return { allowed: false, mode: 'denied', supervised: false, reason: 'Use the U-17 room. Private chats between under-18s are off.' };
      }
      return { allowed: true, mode: 'direct', supervised: false, reason: 'Messaging allowed.' };
    }
  }

  return { allowed: false, mode: 'denied', supervised: false, reason: 'This conversation is not allowed.' };
}
