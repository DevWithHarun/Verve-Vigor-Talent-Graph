import type { RequestHandler } from 'express';

export interface RateLimitOptions {
  max: number;
  windowMs: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export class FixedWindowRateLimitStore {
  private readonly entries = new Map<string, RateLimitEntry>();
  private requestCount = 0;

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly maxKeys = 10_000,
  ) {
    if (!Number.isInteger(max) || max < 1) throw new Error('Rate-limit max must be a positive integer.');
    if (!Number.isInteger(windowMs) || windowMs < 1) throw new Error('Rate-limit windowMs must be a positive integer.');
    if (!Number.isInteger(maxKeys) || maxKeys < 1) throw new Error('Rate-limit maxKeys must be a positive integer.');
  }

  consume(key: string, now = Date.now()): RateLimitDecision {
    this.requestCount += 1;
    if (this.requestCount % 256 === 0) {
      this.removeExpiredEntries(now);
    }

    const current = this.entries.get(key);
    if (!current || current.resetAt <= now) {
      if (this.entries.size >= this.maxKeys) this.removeExpiredEntries(now, true);
      const resetAt = now + this.windowMs;
      this.entries.set(key, { count: 1, resetAt });
      return { allowed: true, limit: this.max, remaining: this.max - 1, resetAt };
    }

    if (current.count >= this.max) {
      return { allowed: false, limit: this.max, remaining: 0, resetAt: current.resetAt };
    }

    current.count += 1;
    return {
      allowed: true,
      limit: this.max,
      remaining: this.max - current.count,
      resetAt: current.resetAt,
    };
  }

  private removeExpiredEntries(now: number, makeRoom = false) {
    let earliestKey: string | undefined;
    let earliestResetAt = Number.POSITIVE_INFINITY;
    for (const [key, entry] of this.entries) {
      if (entry.resetAt <= now) {
        this.entries.delete(key);
      } else if (entry.resetAt < earliestResetAt) {
        earliestKey = key;
        earliestResetAt = entry.resetAt;
      }
    }
    if (makeRoom && this.entries.size >= this.maxKeys && earliestKey) this.entries.delete(earliestKey);
  }
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  const store = new FixedWindowRateLimitStore(options.max, options.windowMs);
  return (req, res, next) => {
    const key = res.locals.authUser?.uid || req.ip || req.socket.remoteAddress || 'unknown';
    const decision = store.consume(key);
    const resetSeconds = Math.ceil(decision.resetAt / 1000);
    res.setHeader('RateLimit-Limit', decision.limit);
    res.setHeader('RateLimit-Remaining', decision.remaining);
    res.setHeader('RateLimit-Reset', resetSeconds);

    if (!decision.allowed) {
      res.setHeader('Retry-After', Math.max(1, resetSeconds - Math.ceil(Date.now() / 1000)));
      res.status(429).json({ error: 'Too many requests. Please retry later.' });
      return;
    }
    next();
  };
}
