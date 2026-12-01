import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { MessagingResult, MessagingService } from '../services/messaging.service.js';
import { MessagingService as DefaultMessagingService } from '../services/messaging.service.js';

function routeParam(req: Request, name: string): string | null {
  const value = req.params[name];
  return typeof value === 'string' ? value : null;
}

export class MessagingController {
  constructor(private readonly messagingService: MessagingService = new DefaultMessagingService()) {}

  private send(
    res: Response,
    next: NextFunction,
    operation: Promise<MessagingResult>,
  ) {
    void operation
      .then(({ status, body }) => res.status(status).json(body))
      .catch(next);
  }

  listTeams: RequestHandler = (req, res, next) => {
    this.send(res, next, this.messagingService.listTeams(req.headers.authorization));
  };

  createTeam: RequestHandler = (req, res, next) => {
    this.send(res, next, this.messagingService.createTeam(req.headers.authorization, req.body));
  };

  listConversations: RequestHandler = (req, res, next) => {
    this.send(res, next, this.messagingService.listConversations(req.headers.authorization));
  };

  getConversation: RequestHandler = (req, res, next) => {
    const conversationId = routeParam(req, 'conversationId');
    if (!conversationId) {
      res.status(400).json({ error: 'Conversation ID is required.' });
      return;
    }
    this.send(
      res,
      next,
      this.messagingService.getConversation(req.headers.authorization, conversationId),
    );
  };

  markConversationRead: RequestHandler = (req, res, next) => {
    this.send(
      res,
      next,
      this.messagingService.markConversationRead(req.headers.authorization, req.body),
    );
  };

  listContacts: RequestHandler = (req, res, next) => {
    this.send(res, next, this.messagingService.listContacts(req.headers.authorization));
  };

  createConversation: RequestHandler = (req, res, next) => {
    this.send(
      res,
      next,
      this.messagingService.createConversation(req.headers.authorization, req.body),
    );
  };

  sendMessage: RequestHandler = (req, res, next) => {
    this.send(res, next, this.messagingService.sendMessage(req.headers.authorization, req.body));
  };

  respondToRequest: RequestHandler = (req, res, next) => {
    this.send(
      res,
      next,
      this.messagingService.respondToRequest(req.headers.authorization, req.body),
    );
  };

  deleteMessage: RequestHandler = (req, res, next) => {
    this.send(res, next, this.messagingService.deleteMessage(req.headers.authorization, req.body));
  };

  createAnnouncement: RequestHandler = (req, res, next) => {
    this.send(
      res,
      next,
      this.messagingService.createAnnouncement(req.headers.authorization, req.body),
    );
  };

  sendCallUp: RequestHandler = (req, res, next) => {
    this.send(res, next, this.messagingService.sendCallUp(req.headers.authorization, req.body));
  };
}
