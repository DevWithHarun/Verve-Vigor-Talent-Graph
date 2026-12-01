import type {
  CreateSupportTicketInput,
  NotifySupportTicketInput,
  ReplyToSupportTicketInput,
  SupportChatInput,
} from '../support.schemas.js';
import { FirebaseSupportRepository, type SupportRepository } from '../repositories/support.repository.js';
import { sendInvitationSms } from '../../../integrations/sms/bulksms.js';

export interface SupportResult {
  status: number;
  body: unknown;
}

function result(status: number, body: unknown): SupportResult {
  return { status, body };
}

function emailError(message: string) {
  return result(400, { error: message });
}

function supportTicketCode() {
  return `TG-${Math.floor(10000 + Math.random() * 90000)}`;
}

function bearerToken(authorization?: string) {
  return authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
}

export class SupportService {
  constructor(private readonly repository: SupportRepository = new FirebaseSupportRepository()) {}

  async chat(input: SupportChatInput): Promise<SupportResult> {
    const apiKey = process.env.GEMINI_API_KEY
      || process.env.AI_INTEGRATIONS_GEMINI_API_KEY
      || process.env.GOOGLE_GENAI_API_KEY;
    if (!apiKey) return result(503, { error: 'Support chat is not configured.' });

    const contents = [
      ...input.history.map((item) => ({
        role: item.role,
        parts: [{ text: item.text }],
      })),
      { role: 'user', parts: [{ text: input.message }] },
    ];
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: 'You are ScoutAI, Talent Graph support and onboarding guide. Help athletes, scouts, coaches, and clubs with onboarding, verification, match logging, and account troubleshooting. If someone needs human support, direct them to create a support ticket. Be friendly and concise.',
            }],
          },
          contents,
          generationConfig: { temperature: 0.6 },
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!response.ok) return result(502, { error: 'Support chat could not reach the AI service.' });
    const data = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const reply = data.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('').trim();
    if (!reply) return result(502, { error: 'Support chat returned an empty response.' });
    return result(200, { reply });
  }

  async createTicket(
    authorization: string | undefined,
    input: CreateSupportTicketInput,
  ): Promise<SupportResult> {
    const token = bearerToken(authorization);
    let senderUserId = 'anonymous';
    if (token) {
      try {
        senderUserId = await this.repository.verifyToken(token);
      } catch (verificationError) {
        console.warn(
          '[support] Optional token verification failed:',
          verificationError instanceof Error ? verificationError.message : 'Unknown verification error',
        );
      }
    }

    const now = new Date();
    const createdAt = now.toISOString();
    const slaHours = input.priority === 'high' ? 1 : input.priority === 'medium' ? 4 : 24;
    const ticketCode = supportTicketCode();
    const ticketId = await this.repository.createTicket({
      senderUserId,
      senderEmail: input.senderEmail,
      senderName: input.senderName || input.senderEmail,
      senderPhone: input.senderPhone,
      source: senderUserId === 'anonymous' ? 'public_guest' : input.source,
      subject: input.subject,
      message: input.message,
      priority: input.priority,
      tag: input.tag || input.category || 'technical',
      userRole: input.userRole,
      attachmentName: input.attachmentName,
      ticketCode,
      slaDeadline: new Date(now.getTime() + slaHours * 60 * 60 * 1000).toISOString(),
      createdAt,
    });
    await this.repository.addTicketMessage(ticketId, {
      senderId: senderUserId,
      senderType: 'user',
      senderName: input.senderName || input.senderEmail,
      body: input.message,
      sentVia: input.source,
      sentAt: createdAt,
    });

    const adminEmail = process.env.ADMIN_EMAIL?.trim();
    if (adminEmail) {
      await this.repository.queueEmail(
        adminEmail,
        `Support ticket ${ticketCode}: ${input.subject}`,
        `From: ${input.senderName || input.senderEmail} <${input.senderEmail}>\nPriority: ${input.priority}\nCategory: ${input.tag || input.category || 'technical'}\n\n${input.message}`,
      );
    } else {
      console.warn('[support] ADMIN_EMAIL is not configured; ticket was saved without an admin email notification.');
    }
    await this.repository.queueEmail(
      input.senderEmail,
      `We received your Talent Graph support ticket ${ticketCode}`,
      `Hello ${input.senderName || input.senderEmail},\n\nWe received your support request: ${input.subject}\nReference: ${ticketCode}\n\nOur team will respond as soon as possible.`,
    );

    return result(201, {
      success: true,
      ticketId,
      ticketCode,
      message: 'Ticket received and notification queued',
      adminNotificationQueued: Boolean(adminEmail),
    });
  }

  async notify(input: NotifySupportTicketInput): Promise<SupportResult> {
    const adminEmail = process.env.ADMIN_EMAIL?.trim();
    if (!adminEmail) return result(503, { error: 'Support notifications are not configured.' });
    const ticketId = input.ticketId || input.ticketCode || `TG-${Date.now()}`;
    const senderName = input.senderName || input.name || 'User';
    const senderEmail = input.senderEmail || input.email || '';
    const subject = input.subject || `Support request from ${senderName}`;
    await this.repository.queueEmail(
      adminEmail,
      `Support request: ${subject}`,
      `Ticket: ${ticketId}\nFrom: ${senderName}${senderEmail ? ` <${senderEmail}>` : ''}\n\n${input.message || ''}`,
    );
    return result(200, { success: true });
  }

  async reply(input: ReplyToSupportTicketInput): Promise<SupportResult> {
    const {
      ticketId,
      replyText,
      agentName = 'Talent Graph Support',
      recipientEmail,
      recipientName = 'User',
      ticketSubject = 'Support Ticket Update',
      recipientPhone,
      sendEmail = true,
      sendSms = false,
      newStatus = 'pending_user',
    } = input;

    let emailSent = false;
    let smsSent = false;
    if (sendEmail) {
      if (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
        return emailError('A valid recipientEmail is required when sending an email reply.');
      }
      await this.repository.queueEmail(
        recipientEmail,
        `Re: ${ticketSubject}`,
        `Hi ${recipientName},\n\n${agentName} replied to support ticket ${ticketId}:\n\n${replyText}`,
      );
      emailSent = true;
    }
    if (sendSms) {
      if (!recipientPhone?.trim()) return emailError('recipientPhone is required when sending an SMS reply.');
      try {
        await sendInvitationSms(
          recipientPhone.trim(),
          `Hi ${recipientName}, Talent Graph Support replied to ticket #${ticketId.slice(0, 8)}: "${replyText.slice(0, 100)}...". Check your email ${recipientEmail || ''} for full details.`,
        );
        smsSent = true;
      } catch (smsError) {
        console.error('[support] SMS reply dispatch failed:', smsError instanceof Error ? smsError.message : 'Unknown error');
        return result(502, { error: 'SMS reply notification could not be sent.' });
      }
    }
    return result(200, { success: true, emailSent, smsSent, ticketId, newStatus });
  }
}
