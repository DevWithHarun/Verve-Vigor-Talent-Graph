import { firebaseAdmin } from '../firebase-admin/admin.js';

export async function queueFirestoreEmail(params: {
  to: string | string[];
  subject: string;
  text: string;
}) {
  const recipients = (Array.isArray(params.to) ? params.to : [params.to])
    .map((recipient) => recipient.trim())
    .filter(Boolean);
  if (recipients.length === 0) throw new Error('At least one email recipient is required.');
  if (recipients.some((recipient) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient))) {
    throw new Error('All email recipients must be valid email addresses.');
  }

  await firebaseAdmin.firestore().collection('mail').add({
    to: recipients,
    message: {
      subject: params.subject,
      text: params.text,
    },
    createdAt: firebaseAdmin.firestore.FieldValue.serverTimestamp(),
  });
}
