import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CreateAthleteInputSchema,
  CreateConversationSchema,
  SendMessageSchema,
  SquadInvitationSchema,
} from './schemas.js';
import { createOpenApiDocument } from './openapi.js';

test('create athlete schema retains its active-status default', () => {
  assert.equal(CreateAthleteInputSchema.parse({ id: 'athlete-1', name: 'A Player' }).status, 'active');
});

test('squad invitations default optional contact fields and require a guardian for minors', () => {
  const adultInvite = SquadInvitationSchema.parse({
    clubId: 'club-1',
    playerName: 'A Player',
    position: 'GK',
    age: 18,
    phone: '0712345678',
    teamName: 'First Team',
  });
  assert.equal(adultInvite.guardianPhone, '');
  assert.equal(adultInvite.email, '');

  const minorResult = SquadInvitationSchema.safeParse({
    clubId: 'club-1',
    playerName: 'A Player',
    position: 'GK',
    age: 17,
    phone: '0712345678',
    teamName: 'First Team',
  });
  assert.equal(minorResult.success, false);
  if (!minorResult.success) {
    assert.deepEqual(minorResult.error.issues[0]?.path, ['guardianPhone']);
  }
});

test('messaging contracts preserve trimming and existing message length limits', () => {
  assert.equal(SendMessageSchema.parse({ conversationId: 'conversation-1', text: ' hello ' }).text, 'hello');
  assert.equal(
    SendMessageSchema.safeParse({ conversationId: 'conversation-1', text: 'x'.repeat(2001) }).success,
    false,
  );
  assert.equal(
    CreateConversationSchema.safeParse({
      clubId: 'club-1',
      type: 'request',
      text: 'x'.repeat(501),
    }).success,
    false,
  );
});

test('generated OpenAPI documents mounted API routes and the live health response', () => {
  const document = createOpenApiDocument();
  assert.ok(document.paths['/health']?.get);
  assert.ok(document.paths['/messaging/requests/action']?.post);
  assert.ok(document.paths['/squad-invitations']?.post);
  assert.equal(document.paths['/healthz'], undefined);
});
