import assert from 'node:assert/strict';
import test from 'node:test';
import { canMessage, isMinor, type MessagingUser } from './index.js';

const adult: MessagingUser = { uid: 'adult', role: 'athlete', clubIds: ['club-a'], age: 21, accountClaimed: true };
const minor: MessagingUser = { uid: 'minor', role: 'athlete', clubIds: ['club-a'], age: 17, accountClaimed: true };
const unknownAge: MessagingUser = { uid: 'unknown', role: 'athlete', clubIds: ['club-a'], accountClaimed: true };
const coach: MessagingUser = { uid: 'coach', role: 'coach', clubIds: ['club-a'], age: 35, accountClaimed: true };
const outsiderCoach: MessagingUser = { uid: 'coach-b', role: 'coach', clubIds: ['club-b'], age: 35, accountClaimed: true };
const scout: MessagingUser = { uid: 'scout', role: 'scout', clubIds: [], age: 40, accountClaimed: true };

test('missing age is treated as minor', () => {
  assert.equal(isMinor(unknownAge), true);
});

test('staff can message an adult athlete in the same club', () => {
  assert.equal(canMessage(coach, adult, { clubId: 'club-a' }).allowed, true);
});

test('staff cannot message outside the club', () => {
  assert.equal(canMessage(coach, outsiderCoach, { clubId: 'club-b' }).allowed, false);
});

test('minor staff chat is supervised', () => {
  const result = canMessage(coach, minor, { clubId: 'club-a' });
  assert.equal(result.allowed, true);
  assert.equal(result.supervised, true);
});

test('minor cannot private chat another minor', () => {
  const otherMinor = { ...minor, uid: 'minor-b' };
  assert.equal(canMessage(minor, otherMinor, { clubId: 'club-a', conversationType: 'direct' }).allowed, false);
});

test('minor cannot team chat with another minor', () => {
  const otherMinor = { ...minor, uid: 'minor-b' };
  assert.equal(canMessage(minor, otherMinor, { clubId: 'club-a', conversationType: 'team' }).allowed, false);
});

test('minor can use a staff team room in their club', () => {
  assert.equal(canMessage(minor, coach, { clubId: 'club-a', conversationType: 'team' }).allowed, true);
});

test('scout cannot message a minor', () => {
  assert.equal(canMessage(scout, minor, { clubId: 'club-a' }).allowed, false);
});

test('scout sends adult athlete a request', () => {
  const result = canMessage(scout, adult, { clubId: 'club-a' });
  assert.equal(result.allowed, true);
  assert.equal(result.mode, 'request');
});

test('unclaimed player cannot be messaged', () => {
  assert.equal(canMessage(coach, { ...adult, unclaimedOrInvited: true }, { clubId: 'club-a' }).allowed, false);
});
