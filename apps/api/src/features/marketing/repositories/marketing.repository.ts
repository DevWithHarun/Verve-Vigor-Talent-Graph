import { firebaseAdmin } from '../../../integrations/firebase-admin/admin.js';
import { queueFirestoreEmail } from '../../../integrations/email/firestore-mail.js';

export interface MarketingUser {
  id: string;
  data: FirebaseFirestore.DocumentData;
}

export interface MarketingRepository {
  listUsers(limit: number): Promise<MarketingUser[]>;
  queueEmail(to: string, subject: string, text: string): Promise<void>;
  saveCampaign(id: string, data: Record<string, unknown>): Promise<void>;
}

export class FirebaseMarketingRepository implements MarketingRepository {
  async listUsers(limit: number) {
    const snapshot = await firebaseAdmin.firestore().collection('users').limit(limit).get();
    return snapshot.docs.map((document) => ({ id: document.id, data: document.data() }));
  }

  async queueEmail(to: string, subject: string, text: string) {
    await queueFirestoreEmail({ to, subject, text });
  }

  async saveCampaign(id: string, data: Record<string, unknown>) {
    await firebaseAdmin.firestore().collection('marketing_campaigns').doc(id).set({
      ...data,
      createdAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
      sentAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
    });
  }
}
