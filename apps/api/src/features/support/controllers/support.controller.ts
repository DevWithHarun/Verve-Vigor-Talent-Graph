import type { NextFunction, RequestHandler, Response } from 'express';
import type { SupportResult, SupportService } from '../services/support.service.js';
import { SupportService as DefaultSupportService } from '../services/support.service.js';

export class SupportController {
  constructor(private readonly supportService: SupportService = new DefaultSupportService()) {}

  private send(res: Response, next: NextFunction, operation: Promise<SupportResult>) {
    void operation
      .then(({ status, body }) => res.status(status).json(body))
      .catch(next);
  }

  chat: RequestHandler = (req, res, next) => {
    this.send(res, next, this.supportService.chat(req.body));
  };

  createTicket: RequestHandler = (req, res, next) => {
    this.send(
      res,
      next,
      this.supportService.createTicket(req.headers.authorization, req.body),
    );
  };

  notify: RequestHandler = (req, res, next) => {
    this.send(res, next, this.supportService.notify(req.body));
  };

  reply: RequestHandler = (req, res, next) => {
    this.send(res, next, this.supportService.reply(req.body));
  };
}
