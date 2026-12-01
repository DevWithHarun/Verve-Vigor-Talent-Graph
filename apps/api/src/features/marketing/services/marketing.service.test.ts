import assert from 'node:assert/strict';
import test from 'node:test';
import { QuickBlastSchema } from '../marketing.schemas.js';
import type {
  MarketingRepository,
  MarketingUser,
} from '../repositories/marketing.repository.js';
import { MarketingService } from './marketing.service.js';

class TestMarketingRepository implements MarketingRepository {
  users: MarketingUser[] = [];
  queuedEmails: Array<{ to: string; subject: string; text: string }> = [];
  campaign: Record<string, unknown> | undefined;

  async listUsers() {
    return this.users;
  }

  async queueEmail(to: string, subject: string, text: string) {
    this.queuedEmails.push({ to, subject, text });
  }

  async saveCampaign(_id: string, data: Record<string, unknown>) {
    this.campaign = data;
  }
}

test('test blasts use the server-configured email instead of request recipients', async () => {
  const previousAdminEmail = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = 'configured@example.test';
  const repository = new TestMarketingRepository();
  const service = new MarketingService(repository);

  try {
    const input = QuickBlastSchema.parse({
      targetAudience: 'custom',
      channel: 'email',
      testOnly: true,
      customEmails: ['request@example.test'],
      subject: 'Hello {{first_name}}',
      emailBody: 'Welcome, {{first_name}}.',
    });
    const result = await service.quickBlast(input);

    assert.equal(result.status, 200);
    assert.deepEqual(repository.queuedEmails.map((email) => email.to), ['configured@example.test']);
    assert.equal(repository.queuedEmails[0]?.subject, 'Hello Admin');
    assert.equal(repository.queuedEmails[0]?.text, 'Welcome, Admin.');
  } finally {
    if (previousAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousAdminEmail;
  }
});

test('coach audience includes coaches but does not widen to scouts', async () => {
  const previousAdminEmail = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = '';
  const repository = new TestMarketingRepository();
  repository.users = [
    { id: 'coach-1', data: { role: 'coach', email: 'coach@example.test' } },
    { id: 'scout-1', data: { role: 'scout', email: 'scout@example.test' } },
  ];
  const service = new MarketingService(repository);
  const input = QuickBlastSchema.parse({
    targetAudience: 'coaches',
    channel: 'email',
    subject: 'Coaches update',
  });

  try {
    await service.quickBlast(input);
    assert.deepEqual(repository.queuedEmails.map((email) => email.to), ['coach@example.test']);
  } finally {
    if (previousAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousAdminEmail;
  }
});
