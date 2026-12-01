export function normalizePhone(phone: string) {
  const clean = phone.replace(/[\s\-().]/g, '');
  if (clean.startsWith('+')) return clean;
  if (clean.startsWith('00')) return `+${clean.slice(2)}`;
  if (clean.startsWith('0') && clean.length === 10) return `+254${clean.slice(1)}`;
  if (clean.length === 9 && !clean.startsWith('0')) return `+254${clean}`;
  return `+${clean}`;
}

export async function sendInvitationSms(phone: string, message: string) {
  const username = process.env.BULKSMS_USERNAME;
  const password = process.env.BULKSMS_PASSWORD;
  if (!username || !password) {
    throw new Error('SMS delivery is not configured on the server.');
  }

  const response = await fetch('https://api.bulksms.com/v1/messages', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([{
      to: normalizePhone(phone),
      body: message,
      from: process.env.BULKSMS_SENDER_ID || 'TalentGraph',
      encoding: 'UNICODE',
    }]),
  });

  if (!response.ok) {
    throw new Error(`SMS provider returned HTTP ${response.status}.`);
  }

  const results = await response.json() as { status?: { type?: string } }[];
  if (!Array.isArray(results) || results[0]?.status?.type === 'ERROR') {
    throw new Error('SMS provider did not accept the invitation message.');
  }
}
