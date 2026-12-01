import { sendInvitationSms } from '../../../integrations/sms/bulksms.js';
import { FirebaseMarketingRepository, type MarketingRepository } from '../repositories/marketing.repository.js';
import type { QuickBlastInput } from '../marketing.schemas.js';

export interface MarketingResult {
  status: number;
  body: unknown;
}

interface EmailRecipient {
  email: string;
  name: string;
  role: string;
}

interface SmsRecipient {
  phone: string;
  name: string;
}

function result(status: number, body: unknown): MarketingResult {
  return { status, body };
}

function personalize(value: string, recipient: EmailRecipient | SmsRecipient) {
  return value
    .replace(/\{\{first_name\}\}/gi, recipient.name)
    .replace(/\{firstName\}/gi, recipient.name);
}

function selectedByAudience(
  user: { data: FirebaseFirestore.DocumentData },
  audience: QuickBlastInput['targetAudience'],
) {
  const role = String(user.data.role || '').toLowerCase();
  if (audience === 'all' || audience === 'custom') return true;
  if (audience === 'clubs') return role === 'club';
  if (audience === 'coaches') return role === 'coach';
  if (audience === 'onboarding_stuck') {
    return !user.data.profileCompleted || user.data.onboardingStep === 'waiting_list';
  }
  if (audience === 'unverified') return !user.data.isEmailVerified;
  return role === audience.slice(0, -1);
}

export class MarketingService {
  constructor(private readonly repository: MarketingRepository = new FirebaseMarketingRepository()) {}

  async quickBlast(input: QuickBlastInput): Promise<MarketingResult> {
    const adminEmail = process.env.ADMIN_EMAIL?.trim();
    if (input.testOnly
      && (input.channel === 'email' || input.channel === 'both')
      && !adminEmail) {
      return result(503, { error: 'Test broadcasts require ADMIN_EMAIL to be configured.' });
    }

    let emailRecipients: EmailRecipient[];
    let smsRecipients: SmsRecipient[];
    if (input.testOnly) {
      emailRecipients = input.channel === 'sms' ? [] : [{
        email: adminEmail!,
        name: 'Admin',
        role: 'admin',
      }];
      const testPhone = process.env.MARKETING_TEST_PHONE?.trim();
      smsRecipients = input.channel === 'email' || !testPhone
        ? []
        : [{ phone: testPhone, name: 'Admin' }];
    } else if (input.targetAudience === 'custom') {
      emailRecipients = input.customEmails.map((email) => ({ email: email.trim(), name: 'User', role: 'custom' }));
      smsRecipients = input.customPhones.map((phone) => ({ phone: phone.trim(), name: 'User' }));
    } else {
      const users = await this.repository.listUsers(300);
      const matchedUsers = users.filter((user) => selectedByAudience(user, input.targetAudience));
      emailRecipients = matchedUsers
        .map((user) => ({
          email: String(user.data.email || '').trim(),
          name: String(user.data.firstName || user.data.displayName || 'Athlete'),
          role: String(user.data.role || 'athlete'),
        }))
        .filter((user) => user.email.includes('@'));
      smsRecipients = matchedUsers
        .map((user) => ({
          phone: String(user.data.phone || user.data.senderPhone || '').trim(),
          name: String(user.data.firstName || user.data.displayName || 'Athlete'),
        }))
        .filter((user) => user.phone.length >= 6);
    }
    if (!input.testOnly && adminEmail && !emailRecipients.some((recipient) => recipient.email === adminEmail)) {
      emailRecipients.push({ email: adminEmail, name: 'Admin', role: 'admin' });
    }

    emailRecipients = [...new Map(emailRecipients.map((recipient) => [
      recipient.email.toLowerCase(),
      recipient,
    ])).values()];
    smsRecipients = [...new Map(smsRecipients.map((recipient) => [
      recipient.phone,
      recipient,
    ])).values()];

    const wantsEmail = input.channel === 'email' || input.channel === 'both';
    const wantsSms = input.channel === 'sms' || input.channel === 'both';
    if (input.testOnly && wantsSms && !smsRecipients.length) {
      return result(503, { error: 'SMS test broadcasts require MARKETING_TEST_PHONE to be configured.' });
    }
    if (wantsEmail && emailRecipients.length === 0) {
      return result(400, { error: 'No email recipients were provided or found.' });
    }
    if (wantsSms && !input.smsBody.trim()) {
      return result(400, { error: 'An SMS body is required for SMS broadcasts.' });
    }
    if (wantsSms && smsRecipients.length === 0) {
      return result(400, { error: 'No SMS recipients were provided or found.' });
    }

    const emailResults = wantsEmail
      ? await Promise.allSettled(emailRecipients.map(async (recipient) => {
        const subject = personalize(input.subject, recipient);
        const body = personalize(input.emailBody, recipient);
        await this.repository.queueEmail(
          recipient.email,
          subject,
          body,
        );
      }))
      : [];
    const smsResults = wantsSms && input.smsBody
      ? await Promise.allSettled(smsRecipients.map(async (recipient) => {
        await sendInvitationSms(recipient.phone, personalize(input.smsBody, recipient));
      }))
      : [];

    const emailQueuedCount = emailResults.filter((item) => item.status === 'fulfilled').length;
    const smsSentCount = smsResults.filter((item) => item.status === 'fulfilled').length;
    const emailFailedCount = emailResults.length - emailQueuedCount;
    const smsFailedCount = smsResults.length - smsSentCount;
    const campaignId = `blast_${Date.now()}`;
    await this.repository.saveCampaign(campaignId, {
      name: input.campaignName,
      channel: input.channel,
      targetAudience: input.targetAudience,
      status: emailFailedCount || smsFailedCount ? 'partial' : 'sent',
      template: {
        subject: input.subject,
        emailBody: input.emailBody,
        smsBody: input.smsBody,
      },
      analytics: {
        sent: emailQueuedCount + smsSentCount,
        emailQueued: emailQueuedCount,
        smsDelivered: smsSentCount,
        emailFailed: emailFailedCount,
        smsFailed: smsFailedCount,
      },
    });

    const totalRecipients = input.channel === 'sms'
      ? smsRecipients.length
      : input.channel === 'email'
        ? emailRecipients.length
        : emailRecipients.length + smsRecipients.length;
    return result(200, {
      success: emailFailedCount === 0 && smsFailedCount === 0,
      campaignId,
      channel: input.channel,
      emailQueuedCount,
      smsSentCount,
      emailFailedCount,
      smsFailedCount,
      totalRecipients,
    });
  }
}
