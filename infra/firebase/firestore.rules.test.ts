import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

let testEnv: RulesTestEnvironment | undefined;

function environment() {
  if (!testEnv) throw new Error('Firestore rules test environment has not been initialized.');
  return testEnv;
}

before(async () => {
  const rules = await readFile(new URL('./firestore.rules', import.meta.url), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-talent-graph',
    firestore: { rules },
  });
});

after(async () => {
  await testEnv?.cleanup();
});

async function seedClub(data: Array<{ uid: string; role: string }>) {
  await environment().withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all(data.map(({ uid, role }) => setDoc(doc(db, `club_members/${uid}_club-1`), {
      userId: uid,
      clubId: 'club-1',
      role,
      status: 'active',
    })));
    await setDoc(doc(db, 'matches/existing-match'), { clubId: 'club-1' });
  });
}

test('public athlete profiles are readable, but anonymous users cannot write them', async () => {
  const db = environment().unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(db, 'athletes/public-athlete')));
  await assertFails(setDoc(doc(db, 'athletes/public-athlete'), { name: 'Guest' }));
});

test('athletes can create their own profile but cannot write another athlete profile', async () => {
  const env = environment();
  await env.clearFirestore();
  const db = env.authenticatedContext('athlete-1').firestore();
  await assertSucceeds(setDoc(doc(db, 'athletes/athlete-1'), { name: 'Athlete' }));
  await assertFails(setDoc(doc(db, 'athletes/athlete-2'), { name: 'Other athlete' }));
});

test('coaches can create matches for their active club', async () => {
  const env = environment();
  await env.clearFirestore();
  await seedClub([{ uid: 'coach-1', role: 'coach' }]);
  const db = env.authenticatedContext('coach-1').firestore();
  await assertSucceeds(setDoc(doc(db, 'matches/coach-match'), { clubId: 'club-1' }));
});

test('analysts can create matches for their active club', async () => {
  const env = environment();
  await env.clearFirestore();
  await seedClub([{ uid: 'analyst-1', role: 'analyst' }]);
  const db = env.authenticatedContext('analyst-1').firestore();
  await assertSucceeds(setDoc(doc(db, 'matches/analyst-match'), { clubId: 'club-1' }));
});

test('scouts can read active club matches but cannot create matches', async () => {
  const env = environment();
  await env.clearFirestore();
  await seedClub([{ uid: 'scout-1', role: 'scout' }]);
  const db = env.authenticatedContext('scout-1').firestore();
  await assertSucceeds(getDoc(doc(db, 'matches/existing-match')));
  await assertFails(setDoc(doc(db, 'matches/scout-match'), { clubId: 'club-1' }));
});

test('club admins require both active membership and authority records', async () => {
  const env = environment();
  await env.clearFirestore();
  await seedClub([{ uid: 'club-admin-1', role: 'admin' }]);
  const db = env.authenticatedContext('club-admin-1').firestore();
  await assertFails(setDoc(doc(db, 'matches/unauthorized-admin-match'), { clubId: 'club-1' }));

  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'club_admins/club-1_club-admin-1'), {
      userId: 'club-admin-1',
      clubId: 'club-1',
      role: 'admin',
      status: 'active',
    });
  });
  await assertSucceeds(setDoc(doc(db, 'matches/admin-match'), { clubId: 'club-1' }));
});

test('platform admins can manage other users by configured admin email claim', async () => {
  const env = environment();
  await env.clearFirestore();
  const db = env.authenticatedContext('platform-admin-1', {
    email: 'admin@talentgraph.africa',
  }).firestore();
  await assertSucceeds(setDoc(doc(db, 'users/athlete-1'), { role: 'athlete' }));
});
