import { z } from 'zod';

export const SupportChatSchema = z.object({
  message: z.string().default(''),
  history: z.array(z.object({
    role: z.enum(['user', 'model']),
    text: z.string(),
  })).max(12).default([]),
});

export const CreateSupportTicketSchema = z.object({
  senderEmail: z.string().email(),
  senderName: z.string().optional(),
  senderPhone: z.string().nullish().transform((value) => value ?? undefined),
  subject: z.string().min(1),
  message: z.string().min(1),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  tag: z.string().optional(),
  category: z.string().optional(),
  source: z.string().default('in_app'),
  userRole: z.string().optional(),
  attachmentName: z.string().optional(),
});

export const NotifySupportTicketSchema = z.object({
  ticketId: z.string().optional(),
  ticketCode: z.string().optional(),
  senderEmail: z.string().optional(),
  email: z.string().optional(),
  senderName: z.string().optional(),
  name: z.string().optional(),
  subject: z.string().optional(),
  message: z.string().optional(),
  category: z.string().optional(),
  tag: z.string().optional(),
}).passthrough();

export const ReplyToSupportTicketSchema = z.object({
  ticketId: z.string().min(1),
  replyText: z.string().min(1),
  agentName: z.string().optional(),
  recipientEmail: z.string().nullish().transform((value) => value ?? undefined),
  recipientName: z.string().optional(),
  ticketSubject: z.string().optional(),
  recipientPhone: z.string().nullish().transform((value) => value ?? undefined),
  sendEmail: z.boolean().default(true),
  sendSms: z.boolean().default(false),
  newStatus: z.string().default('pending_user'),
});

export type SupportChatInput = z.infer<typeof SupportChatSchema>;
export type CreateSupportTicketInput = z.infer<typeof CreateSupportTicketSchema>;
export type NotifySupportTicketInput = z.infer<typeof NotifySupportTicketSchema>;
export type ReplyToSupportTicketInput = z.infer<typeof ReplyToSupportTicketSchema>;
