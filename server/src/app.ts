import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createAttestationMiddleware, type AttestationVerifier } from './middleware/attestation';
import { createEphemeralRateLimiter } from './middleware/rateLimiter';
import {
  MAX_DURATION_MS,
  normalizeAudioMimeType,
  UnsupportedAudioMimeError,
  uploadAudio,
} from './middleware/upload';
import {
  UpstreamModelError,
  UpstreamTimeoutError,
  type VoiceExtractor,
} from './services/geminiVoiceExtractor';

export interface CreateAppOptions {
  model: string;
  extractor: VoiceExtractor;
  attestationVerifier: AttestationVerifier;
  rateLimitPerMinute?: number;
  rateLimitPerDay?: number;
}

export function createApp(options: CreateAppOptions) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);

  const limiter = createEphemeralRateLimiter({
    perMinuteLimit: options.rateLimitPerMinute ?? 15,
    perDayLimit: options.rateLimitPerDay ?? 100,
  });

  const attestMiddleware = createAttestationMiddleware(options.attestationVerifier);

  app.get('/health', (_req, res) => {
    res.json({ ok: true, model: options.model });
  });

  app.post(
    '/api/v1/voice-parse',
    limiter.middleware,
    attestMiddleware,
    uploadAudio.single('audio'),
    async (req: Request, res: Response) => {
      const file = req.file;
      try {
        if (!file || file.buffer.length === 0) {
          res.status(400).json({ error: 'AUDIO_REQUIRED' });
          return;
        }

        const mimeType = normalizeAudioMimeType(file.mimetype);
        if (!mimeType) {
          res.status(400).json({ error: 'UNSUPPORTED_MIME_TYPE' });
          return;
        }

        const rawDuration = (req.body as Record<string, unknown> | undefined)?.['duration_ms'];
        if (rawDuration !== undefined && String(rawDuration).trim().length > 0) {
          const durationMs = Number(rawDuration);
          if (!Number.isFinite(durationMs) || durationMs <= 0) {
            res.status(400).json({ error: 'INVALID_DURATION' });
            return;
          }
          if (durationMs > MAX_DURATION_MS) {
            res.status(413).json({ error: 'DURATION_TOO_LONG' });
            return;
          }
        }

        const rawHint = (req.body as Record<string, unknown> | undefined)?.['language_hint'];
        const trimmedHint = typeof rawHint === 'string' ? rawHint.trim() : '';
        const languageHint = /^[a-zA-Z]{2,5}(?:-[a-zA-Z0-9]{2,8})?$/.test(trimmedHint)
          ? trimmedHint
          : 'bn';

        const result = await options.extractor.extract({
          audioBuffer: file.buffer,
          mimeType,
          languageHint,
        });

        res.status(200).json(result);
      } catch (err) {
        if (err instanceof UpstreamTimeoutError) {
          res.status(504).json({ error: 'UPSTREAM_TIMEOUT' });
          return;
        }
        if (err instanceof UpstreamModelError) {
          res.status(502).json({ error: 'UPSTREAM_BAD_GATEWAY' });
          return;
        }
        res.status(502).json({ error: 'VOICE_PARSE_FAILED' });
      } finally {
        if (file?.buffer) {
          file.buffer.fill(0);
        }
      }
    },
  );

  // Multer & upload validation error handler (never logs payload or client info)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'PAYLOAD_TOO_LARGE' });
        return;
      }
      res.status(400).json({ error: 'UPLOAD_REJECTED' });
      return;
    }
    if (err instanceof UnsupportedAudioMimeError) {
      res.status(400).json({ error: 'UNSUPPORTED_MIME_TYPE' });
      return;
    }
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  });

  return {
    app,
    shutdown: () => {
      limiter.cleanup();
    },
  };
}
