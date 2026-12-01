import { firebaseAdmin } from '../../../integrations/firebase-admin/admin.js';
import { queueFirestoreEmail } from '../../../integrations/email/firestore-mail.js';

export interface SupportTicketRecord {
  senderUserId: string;
  senderEmail: string;
  senderName: string;
  senderPhone?: string;
  source: string;
  subject: string;
  message: string;
  priority: string;
  tag: string;
  userRole?: string;
  attachmentName?: string;
  ticketCode: string;
  slaDeadline: string;
  createdAt: string;
}

export interface SupportRepository {
  verifyToken(token: string): Promise<string>;
  createTicket(ticket: SupportTicketRecord): Promise<string>;
  addTicketMessage(ticketId: string, message: Record<string, unknown>): Promise<void>;
  queueEmail(to: string | string[], subject: string, text: string): Promise<void>;
}

export class FirebaseSupportRepository implements SupportRepository {
  async verifyToken(token: string) {
    return (await firebaseAdmin.auth().verifyIdToken(token)).uid;
  }

  async createTicket(ticket: SupportTicketRecord) {
    const definedFields = Object.fromEntries(
      Object.entries(ticket).filter(([, value]) => value !== undefined),
    );
    const snapshot = await firebaseAdmin.firestore().collection('support_tickets').add({
      ...definedFields,
      status: 'open',
      tags: [ticket.tag],
      accountProvisioned: false,
      isAnonymous: ticket.senderUserId === 'anonymous',
      updatedAt: ticket.createdAt,
      lastMessage: ticket.message.slice(0, 100),
    });
    return snapshot.id;
  }

  async addTicketMessage(ticketId: string, message: Record<string, unknown>) {
    await firebaseAdmin.firestore()
      .collection('support_tickets')
      .doc(ticketId)
      .collection('messages')
      .add(message);
  }

  async queueEmail(to: string | string[], subject: string, text: string) {
    await queueFirestoreEmail({ to, subject, text });
  }
}
