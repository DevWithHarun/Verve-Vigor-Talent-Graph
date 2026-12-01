import { MAX_MESSAGE_LENGTH, MAX_SCOUT_REQUEST_LENGTH } from '@workspace/messaging';
import { SQUAD_INVITATION_POSITIONS } from '@workspace/domain/positions';
import { z } from 'zod';

export const LoginInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const CreateAthleteInputSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2),
  email: z.string().email().optional(),
  clubId: z.string().optional(),
  status: z.enum(['active', 'pending', 'inactive']).default('active'),
});
export type CreateAthleteInput = z.infer<typeof CreateAthleteInputSchema>;

export const UpdateAthleteProfileSchema = z.object({
  firstName: z.string().optional(),
  middleName: z.string().optional(),
  lastName: z.string().optional(),
  preferredName: z.string().optional(),
  dob: z.string().optional(),
  gender: z.string().optional(),
  nationality: z.string().optional(),
  residenceCountry: z.string().optional(),
  city: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  languages: z.string().optional(),
  bio: z.string().optional(),
  sport: z.string().optional(),
  primaryPosition: z.string().optional(),
  secondaryPosition: z.string().optional(),
  preferredFoot: z.string().optional(),
  playingStyle: z.string().optional(),
  currentLevel: z.string().optional(),
  currentClub: z.string().optional(),
  currentTeam: z.string().optional(),
  jerseyNumber: z.string().optional(),
  sportingStatus: z.string().optional(),
  isPublished: z.boolean().optional(),
  publishedAt: z.string().optional(),
});
export type UpdateAthleteProfileInput = z.infer<typeof UpdateAthleteProfileSchema>;

export const PlayerSchema = z.object({
  id: z.string().min(1),
  fullName: z.string().min(2),
  position: z.string().min(2),
  clubId: z.string().optional(),
  status: z.enum(['draft', 'active', 'verified']).default('draft'),
});
export type Player = z.infer<typeof PlayerSchema>;

export const ClubSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2),
  country: z.string().min(2).optional(),
  status: z.enum(['active', 'pending']).default('active'),
});
export type Club = z.infer<typeof ClubSchema>;

export const CreateVerificationRequestSchema = z.object({
  id: z.string().min(1),
  athleteId: z.string().min(1),
  type: z.enum(['adult', 'minor']),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  requestedAt: z.string().datetime().optional(),
});
export type CreateVerificationRequestInput = z.infer<typeof CreateVerificationRequestSchema>;

export const SquadInvitationSchema = z.object({
  clubId: z.string().trim().min(1).max(150),
  playerName: z.string().trim().min(2).max(100),
  position: z.enum(SQUAD_INVITATION_POSITIONS),
  age: z.number().int().min(1).max(100),
  phone: z.string().trim().min(7).max(24),
  guardianPhone: z.string().trim().max(24).optional().default(''),
  email: z.union([z.string().trim().email(), z.literal('')]).optional().default(''),
  teamName: z.string().trim().min(1).max(100),
}).superRefine((invite, context) => {
  if (invite.age < 18 && !invite.guardianPhone.trim()) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['guardianPhone'],
      message: 'A parent or guardian phone number is required for players under 18.',
    });
  }
}).describe('For players under 18, guardianPhone is required.');
export type SquadInvitation = z.infer<typeof SquadInvitationSchema>;

export const CreateTeamSchema = z.object({
  clubId: z.string().min(1),
  name: z.string().trim().min(1).max(60),
});
export type CreateTeamInput = z.infer<typeof CreateTeamSchema>;

export const CreateConversationSchema = z.object({
  recipientId: z.string().min(1).optional(),
  clubId: z.string().min(1),
  teamId: z.string().min(1).optional(),
  type: z.enum(['direct', 'team', 'announcement', 'request']),
  text: z.string().trim().min(1).max(MAX_SCOUT_REQUEST_LENGTH).optional(),
});
export type CreateConversationInput = z.infer<typeof CreateConversationSchema>;

export const ReadConversationSchema = z.object({
  conversationId: z.string().min(1),
});

export const SendMessageSchema = z.object({
  conversationId: z.string().min(1),
  text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});
export type SendMessageInput = z.infer<typeof SendMessageSchema>;

export const ConversationActionSchema = z.object({
  conversationId: z.string().min(1),
  action: z.enum(['accept', 'decline', 'block']),
  reportReason: z.string().trim().min(1).max(500).optional(),
});
export type ConversationActionInput = z.infer<typeof ConversationActionSchema>;

export const SoftDeleteMessageSchema = z.object({
  conversationId: z.string().min(1),
  messageId: z.string().min(1),
});
export type SoftDeleteMessageInput = z.infer<typeof SoftDeleteMessageSchema>;

export const AnnouncementSchema = z.object({
  clubId: z.string().min(1),
  teamId: z.string().min(1).optional(),
  audience: z.enum(['club', 'team', 'users']),
  text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
  source: z.string().min(1),
  sourceId: z.string().min(1).optional(),
  userIds: z.array(z.string().min(1)).max(500).optional(),
});
export type AnnouncementInput = z.infer<typeof AnnouncementSchema>;

export const CallUpSchema = z.object({
  fixtureId: z.string().min(1),
  userIds: z.array(z.string().min(1)).min(1).max(11),
  text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});
export type CallUpInput = z.infer<typeof CallUpSchema>;

export const PublishAthleteProfileSchema = z.object({
  isPublished: z.boolean().optional(),
});

export const JsonObjectSchema = z.record(z.unknown());
export const ApiErrorResponseSchema = z.object({
  error: z.string().optional(),
  message: z.string().optional(),
  issues: z.array(z.unknown()).optional(),
  inviteId: z.string().optional(),
}).passthrough();
export const ItemsResponseSchema = z.object({
  items: z.array(z.unknown()),
  total: z.number(),
}).passthrough();
export const ItemResponseSchema = z.object({
  item: z.unknown(),
  message: z.string().optional(),
}).passthrough();
export const AuthLoginResponseSchema = z.object({
  ok: z.literal(true),
  message: z.string(),
  user: z.object({
    email: z.string(),
    role: z.string(),
  }),
});
export const OkResponseSchema = z.object({ ok: z.boolean() });
export const ConversationIdResponseSchema = z.object({ conversationId: z.string() });
export const TeamCreatedResponseSchema = z.object({
  teamId: z.string(),
  conversationId: z.string(),
});
export const SquadInvitationResponseSchema = z.object({
  success: z.literal(true),
  inviteId: z.string(),
  inviteUrl: z.string().url(),
  smsStatus: z.literal('sent'),
});
export const HealthStatusSchema = z.object({
  ok: z.boolean(),
  service: z.string(),
  timestamp: z.string(),
  status: z.string(),
});
