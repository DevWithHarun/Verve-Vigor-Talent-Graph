import type { NextFunction, RequestHandler, Response } from 'express';
import type { MarketingResult, MarketingService } from '../services/marketing.service.js';
import { MarketingService as DefaultMarketingService } from '../services/marketing.service.js';

export class MarketingController {
  constructor(private readonly marketingService: MarketingService = new DefaultMarketingService()) {}

  quickBlast: RequestHandler = (req, res, next) => {
    this.send(res, next, this.marketingService.quickBlast(req.body));
  };

  private send(res: Response, next: NextFunction, operation: Promise<MarketingResult>) {
    void operation
      .then(({ status, body }) => res.status(status).json(body))
      .catch(next);
  }
}
