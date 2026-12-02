import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const ONE_MINUTE_MS = 60_000;
const ONE_DAY_MS = 86_400_000;
const MAX_BUCKETS = 10_000;

export interface RateLimiterOptions {
  perMinuteLimit?: number;
  perDayLimit?: number;
  now?: () => number;
  secretSalt?: Buffer;
}

export function hashClientKey(rawKey: string, salt: Buffer): string {
  return crypto.createHmac('sha256', salt).update(rawKey).digest('hex');
}

function pruneWindow(timestamps: number[], cutoffMs: number): number[] {
  let firstValid = 0;
  while (firstValid < timestamps.length && (timestamps[firstValid] ?? 0) <= cutoffMs) {
    firstValid += 1;
  }
  return firstValid === 0 ? timestamps : timestamps.slice(firstValid);
}

export function createEphemeralRateLimiter(options: RateLimiterOptions = {}) {
  const perMinuteLimit = options.perMinuteLimit ?? 15;
  const perDayLimit = options.perDayLimit ?? 100;
  const now = options.now ?? (() => Date.now());
  const salt = options.secretSalt ?? crypto.randomBytes(32);

  const buckets = new Map<string, number[]>();

  const sweepTimer = setInterval(() => {
    const dayCutoff = now() - ONE_DAY_MS;
    for (const [key, list] of buckets.entries()) {
      const pruned = pruneWindow(list, dayCutoff);
      if (pruned.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, pruned);
      }
    }
  }, ONE_MINUTE_MS);
  sweepTimer.unref();

  const middleware = (req: Request, res: Response, next: NextFunction) => {
    const rawHeader = req.header('x-client-key')?.trim();
    const rawIdentifier = rawHeader || req.ip || req.socket.remoteAddress || 'anonymous';
    const key = hashClientKey(rawIdentifier, salt);

    const currentMs = now();
    const dayCutoff = currentMs - ONE_DAY_MS;
    const minCutoff = currentMs - ONE_MINUTE_MS;

    if (!buckets.has(key) && buckets.size >= MAX_BUCKETS) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) {
        buckets.delete(oldestKey);
      }
    }

    const existing = buckets.get(key) ?? [];
    const withinDay = pruneWindow(existing, dayCutoff);
    const withinMinute = withinDay.filter((ts) => ts > minCutoff);

    if (withinMinute.length >= perMinuteLimit) {
      const oldestInMinute = withinMinute[0] ?? currentMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldestInMinute + ONE_MINUTE_MS - currentMs) / 1000));
      buckets.set(key, withinDay);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: 'RATE_LIMIT_EXCEEDED' });
      return;
    }

    if (withinDay.length >= perDayLimit) {
      const oldestInDay = withinDay[0] ?? currentMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldestInDay + ONE_DAY_MS - currentMs) / 1000));
      buckets.set(key, withinDay);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: 'RATE_LIMIT_EXCEEDED' });
      return;
    }

    withinDay.push(currentMs);
    buckets.set(key, withinDay);
    next();
  };

  return {
    middleware,
    cleanup: () => {
      clearInterval(sweepTimer);
      buckets.clear();
    },
  };
}
