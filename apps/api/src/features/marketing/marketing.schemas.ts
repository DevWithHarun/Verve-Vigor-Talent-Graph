import { z } from 'zod';

export const QuickBlastSchema = z.object({
  targetAudience: z.enum([
    'athletes',
    'clubs',
    'coaches',
    'scouts',
    'onboarding_stuck',
    'unverified',
    'all',
    'custom',
  ]).default('all'),
  channel: z.enum(['email', 'sms', 'both']).default('email'),
  subject: z.string().default('Talent Graph Update'),
  emailBody: z.string().default(''),
  smsBody: z.string().default(''),
  customEmails: z.array(z.string().email()).default([]),
  customPhones: z.array(z.string().min(6)).default([]),
  campaignName: z.string().default('Quick Broadcast Blast'),
  testOnly: z.boolean().default(false),
});

export type QuickBlastInput = z.infer<typeof QuickBlastSchema>;
