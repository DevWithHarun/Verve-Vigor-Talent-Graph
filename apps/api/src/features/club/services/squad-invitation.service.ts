import {
  SquadInvitationSchema,
  type SquadInvitation,
} from '@workspace/contracts';
import { sendInvitationSms } from '../../../integrations/sms/bulksms.js';
import {
  FirebaseSquadInvitationRepository,
  type SquadInvitationRepository,
} from '../repositories/squad-invitation.repository.js';

export interface InvitationSmsSender {
  send(phone: string, message: string): Promise<void>;
}

type CreateInvitationResult =
  | { status: 201; body: { success: true; inviteId: string; inviteUrl: string; smsStatus: 'sent' } }
  | { status: 400 | 401 | 403 | 502; body: { error: string; inviteId?: string } };

const smsSender: InvitationSmsSender = { send: sendInvitationSms };

export class SquadInvitationService {
  constructor(
    private readonly repository: SquadInvitationRepository = new FirebaseSquadInvitationRepository(),
    private readonly invitationSmsSender: InvitationSmsSender = smsSender,
  ) {}

  async create(token: string, body: unknown, origin?: string): Promise<CreateInvitationResult> {
    let admin;
    try {
      admin = await this.repository.verifyAdminToken(token);
    } catch {
      return { status: 401, body: { error: 'Unauthorized' } };
    }

    const parsed = SquadInvitationSchema.safeParse(body);
    if (!parsed.success) {
      return {
        status: 400,
        body: { error: parsed.error.issues[0]?.message || 'Invalid invitation details.' },
      };
    }

    const invitation: SquadInvitation = parsed.data;
    if (invitation.age < 18 && !invitation.guardianPhone.trim()) {
      return {
        status: 400,
        body: { error: 'A parent or guardian phone number is required for players under 18.' },
      };
    }

    if (!await this.repository.isActiveClubAdmin(admin.uid, invitation.clubId)) {
      return { status: 403, body: { error: 'Only an active club admin can invite squad players.' } };
    }

    const context = await this.repository.getInvitationContext(invitation.clubId, admin);
    const publicAppUrl = process.env.PUBLIC_APP_URL || origin || 'https://talent-graph.vercel.app';
    const createdAt = new Date().toISOString();
    const { inviteId, inviteUrl } = await this.repository.createInvitation(
      invitation,
      admin,
      context,
      publicAppUrl,
      createdAt,
    );

    const smsBody = [
      `Talent Graph invitation for ${context.clubName}`,
      `Hi ${invitation.playerName}, ${context.adminName} has invited you to join ${context.clubName} (${invitation.teamName}) as ${invitation.position}.`,
      'Create or claim your profile, then accept the invite. Your profile is not shared with the club until you accept.',
      `Accept your invite: ${inviteUrl}`,
      'Reply STOP to opt out.',
    ].join('\n');

    try {
      await this.invitationSmsSender.send(invitation.phone, smsBody);
      await this.repository.updateSmsStatus(inviteId, 'sent', new Date().toISOString());
    } catch (error) {
      console.error('[Squad invitations] SMS delivery failed:', error instanceof Error ? error.message : 'Unknown error');
      await this.repository.updateSmsStatus(inviteId, 'failed');
      return {
        status: 502,
        body: {
          error: 'The invite was saved, but the SMS could not be sent. Check the SMS service configuration and try again.',
          inviteId,
        },
      };
    }

    return {
      status: 201,
      body: { success: true, inviteId, inviteUrl, smsStatus: 'sent' },
    };
  }
}
