import assert from 'node:assert/strict';
import test from 'node:test';
import type { SquadInvitation } from '@workspace/contracts';
import type {
  InvitationContext,
  PersistedInvitation,
  SquadInvitationRepository,
  VerifiedInvitationAdmin,
} from '../repositories/squad-invitation.repository.js';
import { SquadInvitationService, type InvitationSmsSender } from './squad-invitation.service.js';

const invitation: SquadInvitation = {
  clubId: 'club-1',
  playerName: 'Amina Ali',
  position: 'GK',
  age: 17,
  phone: '0712345678',
  guardianPhone: '0712345679',
  email: '',
  teamName: 'Under 18s',
};

class FakeRepository implements SquadInvitationRepository {
  readonly admin: VerifiedInvitationAdmin = { uid: 'admin-1', name: 'Club Admin' };
  readonly context: InvitationContext = { clubName: 'Coast FC', adminName: 'Club Admin' };
  readonly persisted: PersistedInvitation = {
    inviteId: 'invite-1',
    inviteUrl: 'https://example.test/join/squad/invite-1',
  };
  readonly smsStatuses: Array<{ status: 'sent' | 'failed'; sentAt?: string }> = [];
  adminCheckCount = 0;
  isAdmin = true;
  verificationError?: Error;

  async verifyAdminToken() {
    if (this.verificationError) throw this.verificationError;
    return this.admin;
  }

  async isActiveClubAdmin() {
    this.adminCheckCount += 1;
    return this.isAdmin;
  }

  async getInvitationContext() {
    return this.context;
  }

  async createInvitation() {
    return this.persisted;
  }

  async updateSmsStatus(_inviteId: string, status: 'sent' | 'failed', sentAt?: string) {
    this.smsStatuses.push({ status, sentAt });
  }
}

class FakeSmsSender implements InvitationSmsSender {
  readonly sent: Array<{ phone: string; message: string }> = [];
  error?: Error;

  async send(phone: string, message: string) {
    if (this.error) throw this.error;
    this.sent.push({ phone, message });
  }
}

test('maps token verification failure to unauthorized', async () => {
  const repository = new FakeRepository();
  repository.verificationError = new Error('invalid token');
  const service = new SquadInvitationService(repository, new FakeSmsSender());

  assert.deepEqual(await service.create('invalid-token', invitation), {
    status: 401,
    body: { error: 'Unauthorized' },
  });
  assert.equal(repository.adminCheckCount, 0);
});

test('creates a persisted invite, sends its SMS, and marks delivery sent', async () => {
  const repository = new FakeRepository();
  const smsSender = new FakeSmsSender();
  const service = new SquadInvitationService(repository, smsSender);
  const previousPublicAppUrl = process.env.PUBLIC_APP_URL;
  process.env.PUBLIC_APP_URL = '';

  try {
    const result = await service.create('valid-token', invitation, 'https://app.example.test');

    assert.deepEqual(result, {
      status: 201,
      body: {
        success: true,
        inviteId: 'invite-1',
        inviteUrl: 'https://example.test/join/squad/invite-1',
        smsStatus: 'sent',
      },
    });
    assert.equal(smsSender.sent[0].phone, invitation.phone);
    assert.match(smsSender.sent[0].message, /Coast FC/);
    assert.match(smsSender.sent[0].message, /https:\/\/example\.test\/join\/squad\/invite-1/);
    assert.equal(repository.smsStatuses[0].status, 'sent');
    assert.ok(repository.smsStatuses[0].sentAt);
  } finally {
    if (previousPublicAppUrl === undefined) delete process.env.PUBLIC_APP_URL;
    else process.env.PUBLIC_APP_URL = previousPublicAppUrl;
  }
});

test('returns a validation error before checking club membership', async () => {
  const repository = new FakeRepository();
  const service = new SquadInvitationService(repository, new FakeSmsSender());

  const result = await service.create('valid-token', { ...invitation, guardianPhone: '' });

  assert.deepEqual(result, {
    status: 400,
    body: { error: 'A parent or guardian phone number is required for players under 18.' },
  });
  assert.equal(repository.adminCheckCount, 0);
});

test('rejects callers without active club admin membership', async () => {
  const repository = new FakeRepository();
  repository.isAdmin = false;
  const service = new SquadInvitationService(repository, new FakeSmsSender());

  assert.deepEqual(await service.create('valid-token', invitation), {
    status: 403,
    body: { error: 'Only an active club admin can invite squad players.' },
  });
  assert.equal(repository.adminCheckCount, 1);
});

test('returns the saved-invite failure response and marks SMS delivery failed', async () => {
  const repository = new FakeRepository();
  const smsSender = new FakeSmsSender();
  smsSender.error = new Error('provider unavailable');
  const service = new SquadInvitationService(repository, smsSender);
  const previousError = console.error;
  console.error = () => {};

  try {
    const result = await service.create('valid-token', invitation, 'https://app.example.test');

    assert.deepEqual(result, {
      status: 502,
      body: {
        error: 'The invite was saved, but the SMS could not be sent. Check the SMS service configuration and try again.',
        inviteId: 'invite-1',
      },
    });
    assert.deepEqual(repository.smsStatuses, [{ status: 'failed', sentAt: undefined }]);
  } finally {
    console.error = previousError;
  }
});
