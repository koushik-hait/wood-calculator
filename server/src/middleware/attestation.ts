import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export type AttestationResult =
  | { ok: true }
  | { ok: false; status: 401 | 403; code: string };

export interface AttestationVerifier {
  verify(req: Request): Promise<AttestationResult>;
}

export class NoopAttestVerifier implements AttestationVerifier {
  async verify(): Promise<AttestationResult> {
    return { ok: true };
  }
}

export class HmacAppAttestVerifier implements AttestationVerifier {
  constructor(
    private readonly secret: string,
    private readonly maxSkewSeconds = 300,
    private readonly nowSeconds: () => number = () => Math.floor(Date.now() / 1000),
  ) {}

  async verify(req: Request): Promise<AttestationResult> {
    const header = req.header('x-app-attest')?.trim();
    if (!header) {
      return { ok: false, status: 401, code: 'ATTESTATION_MISSING' };
    }

    const parts = header.split('.');
    if (parts.length !== 2) {
      return { ok: false, status: 403, code: 'ATTESTATION_INVALID' };
    }

    const [tsStr, providedHex] = parts;
    if (!tsStr || !providedHex || !/^\d+$/.test(tsStr) || !/^[0-9a-f]{64}$/i.test(providedHex)) {
      return { ok: false, status: 403, code: 'ATTESTATION_INVALID' };
    }

    const timestampSec = Number(tsStr);
    if (Math.abs(this.nowSeconds() - timestampSec) > this.maxSkewSeconds) {
      return { ok: false, status: 403, code: 'ATTESTATION_EXPIRED' };
    }

    const expectedBuf = crypto.createHmac('sha256', this.secret).update(tsStr).digest();
    const providedBuf = Buffer.from(providedHex, 'hex');
    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      return { ok: false, status: 403, code: 'ATTESTATION_INVALID' };
    }

    return { ok: true };
  }
}

export function createAttestationMiddleware(verifier: AttestationVerifier) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await verifier.verify(req);
      if (!result.ok) {
        res.status(result.status).json({ error: result.code });
        return;
      }
      next();
    } catch {
      res.status(403).json({ error: 'ATTESTATION_ERROR' });
    }
  };
}
