import { NextRequest, NextResponse } from 'next/server';
import { sendNewTicketNotification } from '@/integrations/email/email';

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    const senderEmail = data.email || process.env.ADMIN_EMAIL?.trim();
    if (!senderEmail) {
      return NextResponse.json({ error: 'ADMIN_EMAIL is not configured.' }, { status: 503 });
    }
    await sendNewTicketNotification({
      ticketId: data.ticketCode || data.ticketId || `TG-${Date.now()}`,
      subject: data.subject || `Support request from ${data.name || 'User'}`,
      message: data.message || '',
      priority: 'medium',
      tag: data.category || 'General',
      senderName: data.name || 'User',
      senderEmail,
      slaDeadline: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
    });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Email delivery failed' }, { status: 500 });
  }
}
