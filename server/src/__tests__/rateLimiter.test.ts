import express from 'express';
import request from 'supertest';
import { createEphemeralRateLimiter, hashClientKey } from '../middleware/rateLimiter';

describe('createEphemeralRateLimiter', () => {
  it('hashes raw identifiers with an ephemeral salt instead of returning raw keys', () => {
    const salt = Buffer.alloc(32, 7);
    const hashed = hashClientKey('203.0.113.10', salt);
    expect(hashed).toMatch(/^[0-9a-f]{64}$/);
    expect(hashed).not.toContain('203.0.113.10');
  });

  it('enforces per-minute limit and resets after 60 seconds', async () => {
    let nowMs = 1_700_000_000_000;
    const limiter = createEphemeralRateLimiter({
      perMinuteLimit: 2,
      perDayLimit: 100,
      now: () => nowMs,
    });

    const app = express();
    app.use(limiter.middleware);
    app.get('/ping', (_req, res) => res.json({ ok: true }));

    try {
      await request(app).get('/ping').set('x-client-key', 'client-a').expect(200);
      await request(app).get('/ping').set('x-client-key', 'client-a').expect(200);
      const blocked = await request(app).get('/ping').set('x-client-key', 'client-a').expect(429);
      expect(blocked.body.error).toBe('RATE_LIMIT_EXCEEDED');
      expect(blocked.headers['retry-after']).toBeDefined();

      // Different client remains unaffected
      await request(app).get('/ping').set('x-client-key', 'client-b').expect(200);

      // Advance past 60s window
      nowMs += 61_000;
      await request(app).get('/ping').set('x-client-key', 'client-a').expect(200);
    } finally {
      limiter.cleanup();
    }
  });

  it('enforces per-day limit across separate minutes', async () => {
    let nowMs = 1_700_000_000_000;
    const limiter = createEphemeralRateLimiter({
      perMinuteLimit: 10,
      perDayLimit: 3,
      now: () => nowMs,
    });

    const app = express();
    app.use(limiter.middleware);
    app.get('/ping', (_req, res) => res.json({ ok: true }));

    try {
      await request(app).get('/ping').set('x-client-key', 'client-daily').expect(200);
      nowMs += 65_000;
      await request(app).get('/ping').set('x-client-key', 'client-daily').expect(200);
      nowMs += 65_000;
      await request(app).get('/ping').set('x-client-key', 'client-daily').expect(200);
      nowMs += 65_000;
      await request(app).get('/ping').set('x-client-key', 'client-daily').expect(429);

      // Advance 24 hours
      nowMs += 86_400_000;
      await request(app).get('/ping').set('x-client-key', 'client-daily').expect(200);
    } finally {
      limiter.cleanup();
    }
  });
});
