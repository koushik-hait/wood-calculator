import crypto from 'node:crypto';
import express from 'express';
import request from 'supertest';
import {
  createAttestationMiddleware,
  HmacAppAttestVerifier,
  NoopAttestVerifier,
} from '../middleware/attestation';

function signAttestHeader(timestampSec: number, secret: string): string {
  const sig = crypto.createHmac('sha256', secret).update(String(timestampSec)).digest('hex');
  return `${timestampSec}.${sig}`;
}

describe('attestation middleware', () => {
  const secret = 'test-shared-secret-value-12345';

  it('allows valid HMAC-signed X-App-Attest header within time window', async () => {
    const fixedNowSec = 1_700_000_000;
    const app = express();
    app.use(createAttestationMiddleware(new HmacAppAttestVerifier(secret, 300, () => fixedNowSec)));
    app.get('/test', (_req, res) => res.json({ ok: true }));

    await request(app)
      .get('/test')
      .set('x-app-attest', signAttestHeader(fixedNowSec - 30, secret))
      .expect(200);
  });

  it('rejects missing, malformed, tampered, and expired headers', async () => {
    const fixedNowSec = 1_700_000_000;
    const app = express();
    app.use(createAttestationMiddleware(new HmacAppAttestVerifier(secret, 300, () => fixedNowSec)));
    app.get('/test', (_req, res) => res.json({ ok: true }));

    await request(app).get('/test').expect(401);
    await request(app).get('/test').set('x-app-attest', 'bad-format').expect(403);
    await request(app)
      .get('/test')
      .set('x-app-attest', signAttestHeader(fixedNowSec - 30, 'wrong-secret-000000'))
      .expect(403);
    await request(app)
      .get('/test')
      .set('x-app-attest', signAttestHeader(fixedNowSec - 600, secret))
      .expect(403);
  });

  it('allows any request when NoopAttestVerifier is configured', async () => {
    const app = express();
    app.use(createAttestationMiddleware(new NoopAttestVerifier()));
    app.get('/test', (_req, res) => res.json({ ok: true }));

    await request(app).get('/test').expect(200);
  });
});
