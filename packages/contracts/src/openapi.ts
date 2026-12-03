
import { OpenAPIRegistry, OpenApiGeneratorV3, extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import type { OpenAPIObject } from 'openapi3-ts/oas30';
import { z } from 'zod';
import {
  AnnouncementSchema,
  ApiErrorResponseSchema,
  AuthLoginResponseSchema,
  CallUpSchema,
  ClubSchema,
  ConversationActionSchema,
  ConversationIdResponseSchema,
  CreateAthleteInputSchema,
  CreateConversationSchema,
  CreateTeamSchema,
  CreateVerificationRequestSchema,
  HealthStatusSchema,
  ItemResponseSchema,
  ItemsResponseSchema,
  JsonObjectSchema,
  LoginInputSchema,
  OkResponseSchema,
  PlayerSchema,
  PublishAthleteProfileSchema,
  ReadConversationSchema,
  SendMessageSchema,
  SoftDeleteMessageSchema,
  SquadInvitationSchema,
  SquadInvitationResponseSchema,
  TeamCreatedResponseSchema,
  UpdateAthleteProfileSchema,
} from './schemas.js';

extendZodWithOpenApi(z);

const registry = new OpenAPIRegistry();

const schemas = {
  Announcement: registry.register('Announcement', AnnouncementSchema),
  ApiErrorResponse: registry.register('ApiErrorResponse', ApiErrorResponseSchema),
  AuthLoginResponse: registry.register('AuthLoginResponse', AuthLoginResponseSchema),
  CallUp: registry.register('CallUp', CallUpSchema),
  Club: registry.register('Club', ClubSchema),
  ConversationAction: registry.register('ConversationAction', ConversationActionSchema),
  ConversationIdResponse: registry.register('ConversationIdResponse', ConversationIdResponseSchema),
  CreateAthleteInput: registry.register('CreateAthleteInput', CreateAthleteInputSchema),
  CreateConversation: registry.register('CreateConversation', CreateConversationSchema),
  CreateTeam: registry.register('CreateTeam', CreateTeamSchema),
  CreateVerificationRequest: registry.register('CreateVerificationRequest', CreateVerificationRequestSchema),
  HealthStatus: registry.register('HealthStatus', HealthStatusSchema),
  ItemResponse: registry.register('ItemResponse', ItemResponseSchema),
  ItemsResponse: registry.register('ItemsResponse', ItemsResponseSchema),
  JsonObject: registry.register('JsonObject', JsonObjectSchema),
  LoginInput: registry.register('LoginInput', LoginInputSchema),
  OkResponse: registry.register('OkResponse', OkResponseSchema),
  Player: registry.register('Player', PlayerSchema),
  PublishAthleteProfile: registry.register('PublishAthleteProfile', PublishAthleteProfileSchema),
  ReadConversation: registry.register('ReadConversation', ReadConversationSchema),
  SendMessage: registry.register('SendMessage', SendMessageSchema),
  SoftDeleteMessage: registry.register('SoftDeleteMessage', SoftDeleteMessageSchema),
  SquadInvitation: registry.register('SquadInvitation', SquadInvitationSchema),
  SquadInvitationResponse: registry.register('SquadInvitationResponse', SquadInvitationResponseSchema),
  TeamCreatedResponse: registry.register('TeamCreatedResponse', TeamCreatedResponseSchema),
  UpdateAthleteProfile: registry.register('UpdateAthleteProfile', UpdateAthleteProfileSchema),
};

type Method = 'get' | 'post' | 'put' | 'patch';

interface EndpointOptions {
  body?: z.ZodType;
  params?: z.ZodObject<z.ZodRawShape>;
  response?: z.ZodType;
  errorStatuses?: number[];
  status?: 200 | 201;
  tag: string;
  summary: string;
}

function registerEndpoint(method: Method, path: string, options: EndpointOptions) {
  const response = {
    description: 'Successful response',
    content: { 'application/json': { schema: options.response ?? schemas.JsonObject } },
  };

  const responses: Record<string, typeof response> = {
    [options.status ?? 200]: response,
  };

  for (const status of options.errorStatuses ?? []) {
    responses[status] = {
      description: 'Error response',
      content: { 'application/json': { schema: schemas.ApiErrorResponse } },
    };
  }

  registry.registerPath({
    method,
    path,
    tags: [options.tag],
    summary: options.summary,
    ...(options.params || options.body
      ? {
          request: {
            ...(options.params ? { params: options.params } : {}),
            ...(options.body
              ? { body: { content: { 'application/json': { schema: options.body } } } }
              : {}),
          },
        }
      : {}),
    responses,
  });
}

const idParams = z.object({ id: z.string() });
const conversationIdParams = z.object({ conversationId: z.string() });

registerEndpoint('post', '/auth/login', { body: schemas.LoginInput, response: schemas.AuthLoginResponse, errorStatuses: [400], tag: 'auth', summary: 'Log in' });
registerEndpoint('get', '/health', { response: schemas.HealthStatus, tag: 'health', summary: 'Health check' });
registerEndpoint('get', '/athletes', { response: schemas.ItemsResponse, tag: 'athletes', summary: 'List athletes' });
registerEndpoint('post', '/athletes', { body: schemas.CreateAthleteInput, response: schemas.ItemResponse, errorStatuses: [400], status: 201, tag: 'athletes', summary: 'Create an athlete' });
registerEndpoint('get', '/athletes/{id}', { params: idParams, response: schemas.ItemResponse, errorStatuses: [404], tag: 'athletes', summary: 'Get an athlete' });
registerEndpoint('patch', '/athletes/{id}', { params: idParams, body: schemas.UpdateAthleteProfile, response: schemas.ItemResponse, errorStatuses: [400], tag: 'athletes', summary: 'Update an athlete profile' });
registerEndpoint('put', '/athletes/{id}', { params: idParams, body: schemas.UpdateAthleteProfile, response: schemas.ItemResponse, errorStatuses: [400], tag: 'athletes', summary: 'Replace an athlete profile' });
registerEndpoint('post', '/athletes/{id}/publish', { params: idParams, body: schemas.PublishAthleteProfile, tag: 'athletes', summary: 'Publish an athlete profile' });
registerEndpoint('patch', '/athletes/{id}/publish', { params: idParams, body: schemas.PublishAthleteProfile, tag: 'athletes', summary: 'Update athlete publication state' });
registerEndpoint('get', '/athletes/{id}/career', { params: idParams, response: schemas.ItemResponse, tag: 'athletes', summary: 'Get an athlete career profile' });
registerEndpoint('put', '/athletes/{id}/career', { params: idParams, body: JsonObjectSchema, tag: 'athletes', summary: 'Update an athlete career profile' });
registerEndpoint('post', '/athletes/{id}/career', { params: idParams, body: JsonObjectSchema, tag: 'athletes', summary: 'Update an athlete career profile' });
registerEndpoint('post', '/athletes/{id}/career/timeline', { params: idParams, body: JsonObjectSchema, status: 201, tag: 'athletes', summary: 'Add a career timeline entry' });
registerEndpoint('post', '/athletes/{id}/career/transfers', { params: idParams, body: JsonObjectSchema, status: 201, tag: 'athletes', summary: 'Add a career transfer' });
registerEndpoint('post', '/athletes/{id}/career/achievements', { params: idParams, body: JsonObjectSchema, status: 201, tag: 'athletes', summary: 'Add a career achievement' });
registerEndpoint('get', '/players', { response: schemas.ItemsResponse, tag: 'players', summary: 'List players' });
registerEndpoint('post', '/players', { body: schemas.Player, response: schemas.ItemResponse, errorStatuses: [400], status: 201, tag: 'players', summary: 'Create a player' });
registerEndpoint('get', '/players/{id}', { params: idParams, response: schemas.ItemResponse, errorStatuses: [404], tag: 'players', summary: 'Get a player' });
registerEndpoint('get', '/clubs', { response: schemas.ItemsResponse, tag: 'clubs', summary: 'List clubs' });
registerEndpoint('post', '/clubs', { body: schemas.Club, response: schemas.ItemResponse, errorStatuses: [400], status: 201, tag: 'clubs', summary: 'Create a club' });
registerEndpoint('get', '/verification/requests', { response: schemas.ItemsResponse, tag: 'verification', summary: 'List verification requests' });
registerEndpoint('post', '/verification/requests', { body: schemas.CreateVerificationRequest, response: schemas.ItemResponse, errorStatuses: [400], status: 201, tag: 'verification', summary: 'Create a verification request' });
registerEndpoint('post', '/squad-invitations', { body: schemas.SquadInvitation, response: schemas.SquadInvitationResponse, errorStatuses: [400, 401, 403, 500, 502], status: 201, tag: 'squad-invitations', summary: 'Invite a squad player' });
registerEndpoint('get', '/messaging/teams', { tag: 'messaging', summary: 'List messaging teams' });
registerEndpoint('post', '/messaging/teams', { body: schemas.CreateTeam, response: schemas.TeamCreatedResponse, errorStatuses: [400, 401, 403, 409], status: 201, tag: 'messaging', summary: 'Create a messaging team' });
registerEndpoint('get', '/messaging/conversations', { tag: 'messaging', summary: 'List conversations' });
registerEndpoint('get', '/messaging/conversations/{conversationId}', { params: conversationIdParams, tag: 'messaging', summary: 'Get a conversation and its messages' });
registerEndpoint('post', '/messaging/conversations/read', { body: schemas.ReadConversation, response: schemas.OkResponse, errorStatuses: [400, 401, 403, 404], tag: 'messaging', summary: 'Mark a conversation as read' });
registerEndpoint('get', '/messaging/contacts', { tag: 'messaging', summary: 'List messaging contacts' });
registerEndpoint('post', '/messaging/conversations', { body: schemas.CreateConversation, response: schemas.ConversationIdResponse, errorStatuses: [400, 401, 403, 429], status: 201, tag: 'messaging', summary: 'Create a conversation' });
registerEndpoint('post', '/messaging/messages', { body: schemas.SendMessage, response: schemas.OkResponse, errorStatuses: [400, 401, 403, 404], status: 201, tag: 'messaging', summary: 'Send a message' });
registerEndpoint('post', '/messaging/requests/action', { body: schemas.ConversationAction, response: schemas.OkResponse, errorStatuses: [400, 401, 403, 404], tag: 'messaging', summary: 'Respond to a conversation request' });
registerEndpoint('post', '/messaging/messages/delete', { body: schemas.SoftDeleteMessage, response: schemas.OkResponse, errorStatuses: [400, 401, 403, 404], tag: 'messaging', summary: 'Delete a message' });
registerEndpoint('post', '/messaging/announcements', { body: schemas.Announcement, response: schemas.ConversationIdResponse, errorStatuses: [400, 401, 403], status: 201, tag: 'messaging', summary: 'Create a club announcement' });
registerEndpoint('post', '/messaging/call-ups', { body: schemas.CallUp, response: schemas.ConversationIdResponse, errorStatuses: [400, 401, 403], status: 201, tag: 'messaging', summary: 'Send a fixture call-up' });

export function createOpenApiDocument(): OpenAPIObject {
  const generator = new OpenApiGeneratorV3(registry.definitions);

  return generator.generateDocument({
    openapi: '3.0.0',
    info: {
      title: 'Talent Graph API',
      version: '0.1.0',
      description: 'HTTP API contracts for Talent Graph.',
    },
    servers: [{ url: '/api', description: 'API base path' }],
  });
                                        }
  
