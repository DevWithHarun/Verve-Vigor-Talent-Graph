import assert from 'node:assert/strict';
import test from 'node:test';
import type { SupportRepository, SupportTicketRecord } from '../repositories/support.repository.js';
import { SupportService } from './support.service.js';

class TestSupportRepository implements SupportRepository {
  ticket: SupportTicketRecord | undefined;
  emails: Array<{ to: string | string[]; subject: string; text: string }> = [];

  async verifyToken() {
    return 'user-1';
  }

  async createTicket(ticket: SupportTicketRecord) {
    this.ticket = ticket;
    return 'ticket-doc-1';
  }

  async addTicketMessage() {}

  async queueEmail(to: string | string[], subject: string, text: string) {
    this.emails.push({ to, subject, text });
  }
}

test('createTicket stores the ticket and queues notifications using the configured admin recipient', async () => {
  const previousAdminEmail = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = 'support@example.test';
  const repository = new TestSupportRepository();
  const service = new SupportService(repository);

  try {
    const result = await service.createTicket('Bearer valid-token', {
      senderEmail: 'athlete@example.test',
      senderName: 'Athlete',
      senderPhone: undefined,
      subject: 'Cannot verify my account',
      message: 'The verification link expired.',
      priority: 'high',
      tag: 'account',
      category: undefined,
      source: 'in_app',
      userRole: undefined,
      attachmentName: undefined,
    });

    assert.equal(result.status, 201);
    assert.equal(repository.ticket?.senderUserId, 'user-1');
    assert.ok(repository.ticket);
    assert.equal(repository.ticket.slaDeadline, new Date(
      new Date(repository.ticket.createdAt).getTime() + 60 * 60 * 1000,
    ).toISOString());
    assert.deepEqual(repository.emails.map((email) => email.to), [
      'support@example.test',
      'athlete@example.test',
    ]);
  } finally {
    if (previousAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousAdminEmail;
  }
});
