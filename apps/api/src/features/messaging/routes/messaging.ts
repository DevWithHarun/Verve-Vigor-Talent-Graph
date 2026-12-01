import { Router } from 'express';
import {
  AnnouncementSchema,
  CallUpSchema,
  ConversationActionSchema,
  CreateConversationSchema,
  CreateTeamSchema,
  SendMessageSchema,
  SoftDeleteMessageSchema,
} from '@workspace/contracts';
import { validateBody } from '../../../shared/middleware/validate.js';
import { MessagingController } from '../controllers/messaging.controller.js';

export const messagingRouter = Router();
const messagingController = new MessagingController();

messagingRouter.get('/teams', messagingController.listTeams);
messagingRouter.post('/teams', validateBody(CreateTeamSchema), messagingController.createTeam);
messagingRouter.get('/conversations', messagingController.listConversations);
messagingRouter.get('/conversations/:conversationId', messagingController.getConversation);
messagingRouter.post('/conversations/read', messagingController.markConversationRead);
messagingRouter.get('/contacts', messagingController.listContacts);
messagingRouter.post(
  '/conversations',
  validateBody(CreateConversationSchema),
  messagingController.createConversation,
);
messagingRouter.post('/messages', validateBody(SendMessageSchema), messagingController.sendMessage);
messagingRouter.post(
  '/requests/action',
  validateBody(ConversationActionSchema),
  messagingController.respondToRequest,
);
messagingRouter.post(
  '/messages/delete',
  validateBody(SoftDeleteMessageSchema),
  messagingController.deleteMessage,
);
messagingRouter.post(
  '/announcements',
  validateBody(AnnouncementSchema),
  messagingController.createAnnouncement,
);
messagingRouter.post('/call-ups', validateBody(CallUpSchema), messagingController.sendCallUp);
