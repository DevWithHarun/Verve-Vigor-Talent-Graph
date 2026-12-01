import { firebaseAdmin } from '../../../integrations/firebase-admin/admin.js';

export const SERVER_TIMESTAMP = Symbol('serverTimestamp');

export interface MessagingDocument {
  id: string;
  data: FirebaseFirestore.DocumentData;
}

export interface MessagingQueryFilter {
  field: string;
  operator: FirebaseFirestore.WhereFilterOp;
  value: unknown;
}

export interface MessagingQueryOptions {
  limit?: number;
  orderBy?: { field: string; direction: 'asc' | 'desc' };
}

export type MessagingWrite =
  | { type: 'set'; path: string; data: Record<string, unknown>; merge?: boolean }
  | { type: 'update'; path: string; data: Record<string, unknown> };

export interface MessagingRepository {
  verifyToken(token: string): Promise<string>;
  get(path: string): Promise<MessagingDocument | null>;
  query(
    collectionPath: string,
    filters?: MessagingQueryFilter[],
    options?: MessagingQueryOptions,
  ): Promise<MessagingDocument[]>;
  add(collectionPath: string, data: Record<string, unknown>): Promise<string>;
  create(path: string, data: Record<string, unknown>): Promise<void>;
  set(path: string, data: Record<string, unknown>, merge?: boolean): Promise<void>;
  update(path: string, data: Record<string, unknown>): Promise<void>;
  batch(writes: MessagingWrite[]): Promise<void>;
  updateDailyRequestCount(uid: string, day: string, limit: number): Promise<boolean>;
}

function resolveServerTimestamps(value: unknown): unknown {
  if (value === SERVER_TIMESTAMP) return firebaseAdmin.firestore.FieldValue.serverTimestamp();
  if (Array.isArray(value)) return value.map(resolveServerTimestamps);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, resolveServerTimestamps(item)]),
    );
  }
  return value;
}

export class FirebaseMessagingRepository implements MessagingRepository {
  async verifyToken(token: string) {
    return (await firebaseAdmin.auth().verifyIdToken(token)).uid;
  }

  async get(path: string) {
    const snapshot = await firebaseAdmin.firestore().doc(path).get();
    return snapshot.exists ? { id: snapshot.id, data: snapshot.data() ?? {} } : null;
  }

  async query(
    collectionPath: string,
    filters: MessagingQueryFilter[] = [],
    options: MessagingQueryOptions = {},
  ) {
    let query: FirebaseFirestore.Query = firebaseAdmin.firestore().collection(collectionPath);
    for (const filter of filters) {
      query = query.where(filter.field, filter.operator, filter.value);
    }
    if (options.orderBy) {
      query = query.orderBy(options.orderBy.field, options.orderBy.direction);
    }
    if (options.limit !== undefined) query = query.limit(options.limit);

    const snapshot = await query.get();
    return snapshot.docs.map((document) => ({ id: document.id, data: document.data() }));
  }

  async add(collectionPath: string, data: Record<string, unknown>) {
    const reference = await firebaseAdmin.firestore()
      .collection(collectionPath)
      .add(resolveServerTimestamps(data) as FirebaseFirestore.DocumentData);
    return reference.id;
  }

  async create(path: string, data: Record<string, unknown>) {
    await firebaseAdmin.firestore().doc(path)
      .create(resolveServerTimestamps(data) as FirebaseFirestore.DocumentData);
  }

  async set(path: string, data: Record<string, unknown>, merge = false) {
    await firebaseAdmin.firestore().doc(path)
      .set(resolveServerTimestamps(data) as FirebaseFirestore.DocumentData, { merge });
  }

  async update(path: string, data: Record<string, unknown>) {
    await firebaseAdmin.firestore().doc(path)
      .update(resolveServerTimestamps(data) as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>);
  }

  async batch(writes: MessagingWrite[]) {
    const batch = firebaseAdmin.firestore().batch();
    for (const write of writes) {
      const reference = firebaseAdmin.firestore().doc(write.path);
      if (write.type === 'set') {
        batch.set(
          reference,
          resolveServerTimestamps(write.data) as FirebaseFirestore.DocumentData,
          { merge: write.merge ?? false },
        );
      } else {
        batch.update(
          reference,
          resolveServerTimestamps(write.data) as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>,
        );
      }
    }
    await batch.commit();
  }

  async updateDailyRequestCount(uid: string, day: string, limit: number) {
    const reference = firebaseAdmin.firestore().doc(`messagingRateLimits/${uid}_${day}`);
    return firebaseAdmin.firestore().runTransaction(async (transaction) => {
      const current = await transaction.get(reference);
      const count = current.data()?.requestCount || 0;
      if (count >= limit) return false;
      transaction.set(reference, {
        requestCount: count + 1,
        updatedAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
      return true;
    });
  }
}
