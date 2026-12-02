# Wood CFT Calculator — Milestone 4 (Voice Input, Stateless Node.js Proxy & Offline Bengali Fallback) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver Milestone 4 across `server/` and `mobile/`: a stateless Node.js 20 voice proxy powered by `@google/genai` (`gemini-4-hydrogen`, `store: false`, memory-only uploads), mobile 15-second audio capture (`expo-audio`), automatic offline Bengali speech fallback (`@react-native-community/netinfo` + `expo-speech-recognition` + `LocalBengaliParser`), and an inline editable Confirmation Bottom Sheet wired into Calculator (`app/(tabs)/index.tsx`) and `LotCartContext`.

**Architecture:** `server/` separates its pure Express app (`app.ts`) from process startup (`index.ts`) with `multer.memoryStorage()`, ephemeral HMAC-hashed sliding-window rate limits (`15/min`, `100/day`), pluggable `AttestationVerifier`, zero logging, buffer wiping (`fill(0)`), and `geminiVoiceExtractor.ts`. On `mobile/`, pure domain modules (`voiceContract.ts`, `localBengaliParser.ts`, `hmacAttest.ts`) reuse `src/domain/math` and `src/features/calculator/calculatorForm.ts` for all validation and CFT/CBM math, while native adapters (`onlineVoiceParser.ts`, `offlineSpeechParser.ts`, `useVoiceCapture.ts`) and UI (`VoiceMicButton.tsx`, `VoiceConfirmationSheet.tsx`) integrate cleanly into `app/(tabs)/index.tsx`.

**Tech Stack:** Node.js 20 LTS, Express, Multer, `@google/genai` >= 3.5.0, Jest + Supertest (`server/`); React Native 0.88, React 19.3, Expo SDK 58, `expo-audio`, `expo-file-system`, `expo-speech-recognition`, `@react-native-community/netinfo`, `i18next`, TypeScript strict mode, Jest (`jest-expo`), `@testing-library/react-native` v14+ (`mobile/`).

## Global Constraints

- **Design Spec:** `docs/superpowers/specs/2026-12-02-milestone-4-voice-input-design.md` (`e5a9364` on `main`).
- **Baseline:** `main` at `3877397` / `e5a9364` (20 test suites / 95 tests passing in `mobile/`).
- **Package manager:** `npm` inside `server/` and `mobile/`. Install Expo packages in `mobile/` via `npx expo install`.
- **TypeScript strictness:** `"strict": true` in both workspaces; `noUncheckedIndexedAccess: true` in `mobile/` and `server/`. `npm run typecheck` (`tsc --noEmit`) must exit `0` in both `server/` and `mobile/`.
- **Zero retention & zero logging:** `server/` MUST use `multer.memoryStorage()`, call `ai.interactions.create(..., { store: false, ... })`, overwrite `req.file.buffer.fill(0)` in `finally`, and NEVER log request IPs, headers, audio metadata, or speech transcripts.
- **No LLM arithmetic:** Gemini returns parsed measurement JSON only; all Hoppus/Sawn/Tree math runs strictly locally via `mobile/src/domain/math` (`calculateVolume`, `validateCalcInput`).
- **Android permissions:** `mobile/app.json` `android.permissions` must contain ONLY `["android.permission.RECORD_AUDIO"]` (`enableBackgroundPlayback: false`, `enableBackgroundRecording: false`).
- **RNTL v14 async API:** Always `await render(...)`, `await renderHook(...)`, `await fireEvent.*(...)`, and `await act(...)` in `mobile/` component tests.
- **Contrast & theme:** Text over `colors.primary` uses `colors.primaryText`; text over `colors.secondary` uses `colors.secondaryText`; text over `colors.warningSurface` uses `colors.text` / `colors.warning`.
- **Bilingual parity:** `en.json` and `bn.json` must maintain 100% recursive key parity with zero empty strings.

---

## File Map

| Path | Responsibility |
| --- | --- |
| `server/package.json` | Node 20 Express + `@google/genai` + Jest/Supertest workspace scripts & deps |
| `server/tsconfig.json` | Strict CommonJS/NodeNext TypeScript config for Express + Jest |
| `server/jest.config.cjs` | Jest `ts-jest` config for `server/src/__tests__/` |
| `server/.env.example` | Documented env vars (`PORT`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `ATTESTATION_MODE`, `APP_ATTEST_SECRET`, `REQUEST_TIMEOUT_MS`) |
| `server/Dockerfile` | Production multi-stage Cloud Run / Render Node 20 Alpine image |
| `server/src/config.ts` | Typed runtime configuration parser with validation |
| `server/src/middleware/rateLimiter.ts` | Ephemeral salted HMAC-SHA256 hashed-key sliding-window limiter (`15/min`, `100/day`) |
| `server/src/middleware/attestation.ts` | Pluggable `AttestationVerifier` (`HmacAppAttestVerifier`, `NoopAttestVerifier`) |
| `server/src/services/voiceSchema.ts` | Gemini Interactions JSON Schema + strict `VoiceParseResponse` runtime sanitizer |
| `server/src/services/geminiVoiceExtractor.ts` | `@google/genai` `interactions.create` (`gemini-4-hydrogen`, `store: false`) with `8000 ms` abort |
| `server/src/middleware/upload.ts` | `multer.memoryStorage()`, `1 MB` cap, MIME whitelist (`m4a`, `mp4`, `wav`, `webm`) |
| `server/src/app.ts` | Express app factory (`GET /health`, `POST /api/v1/voice-parse`), buffer zeroing, error mapping |
| `server/src/index.ts` | Process entrypoint starting HTTP server |
| `mobile/package.json` | Add `expo-audio`, `expo-file-system`, `expo-speech-recognition`, `@react-native-community/netinfo` |
| `mobile/app.json` | Add `RECORD_AUDIO` permission + `expo-audio` & `expo-speech-recognition` plugins |
| `mobile/src/theme/tokens.ts` | Add `warning` & `warningSurface` light/dark color tokens |
| `mobile/src/i18n/locales/en.json` | Add `voice.*` English keys |
| `mobile/src/i18n/locales/bn.json` | Add matching Bengali keys (100% parity) |
| `mobile/src/features/voice/voiceContract.ts` | Shared wire contract types, bounds checks, species matcher, item draft normalizer |
| `mobile/src/features/voice/localBengaliParser.ts` | Pure offline Bengali numerals/words + timber term parser |
| `mobile/src/features/voice/hmacAttest.ts` | Pure-TS HMAC-SHA256 `X-App-Attest` header generator |
| `mobile/src/features/voice/onlineVoiceParser.ts` | Multipart fetch uploader with `8000 ms` `AbortController` & status error mapping |
| `mobile/src/features/voice/offlineSpeechParser.ts` | `ExpoSpeechRecognitionModule` adapter + `bn-IN` offline pack check & download trigger |
| `mobile/src/features/voice/useVoiceCapture.ts` | Unified hook orchestrating `NetInfo`, `expo-audio` (15s auto-stop + cleanup), and offline fallback |
| `mobile/src/features/voice/VoiceMicButton.tsx` | Calculator mic button + live `0:00 / 0:15` recording bar |
| `mobile/src/features/voice/VoiceConfirmationSheet.tsx` | Bottom-sheet modal with transcript, translation, inline editing, amber review lock |
| `mobile/app/(tabs)/index.tsx` | Wire `useVoiceCapture`, `VoiceMicButton`, status/error banners, and `VoiceConfirmationSheet` |

---

### Task 1: `server/` Workspace Scaffold, Config, Ephemeral Rate Limiter & Attestation Middleware (TDD)

**Files:**
- Create: `server/package.json`
- Create: `server/tsconfig.json`
- Create: `server/jest.config.cjs`
- Create: `server/.env.example`
- Create: `server/Dockerfile`
- Create: `server/src/config.ts`
- Create: `server/src/middleware/rateLimiter.ts`
- Create: `server/src/middleware/attestation.ts`
- Test: `server/src/__tests__/rateLimiter.test.ts`
- Test: `server/src/__tests__/attestation.test.ts`

**Interfaces:**
- Produces:
  - `loadServerConfig(env?: NodeJS.ProcessEnv): ServerConfig`
  - `createEphemeralRateLimiter(options?: { perMinuteLimit?: number; perDayLimit?: number; now?: () => number; secretSalt?: Buffer }): { middleware: RequestHandler; cleanup: () => void }`
  - `AttestationVerifier`, `HmacAppAttestVerifier`, `NoopAttestVerifier`, `createAttestationMiddleware(verifier: AttestationVerifier): RequestHandler`

- [ ] **Step 1: Scaffold `server/` config files and install dependencies**

Create `server/package.json`:

```json
{
  "name": "wood-calculator-voice-proxy",
  "version": "1.0.0",
  "private": true,
  "type": "commonjs",
  "main": "dist/index.js",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "typecheck": "tsc --noEmit",
    "test": "jest"
  },
  "dependencies": {
    "@google/genai": "^3.5.0",
    "express": "^5.1.0",
    "multer": "^2.0.1"
  },
  "devDependencies": {
    "@types/express": "^5.0.0",
    "@types/jest": "^30.0.0",
    "@types/multer": "^2.0.0",
    "@types/node": "^22.0.0",
    "@types/supertest": "^6.0.3",
    "jest": "^30.0.0",
    "supertest": "^7.1.0",
    "ts-jest": "^29.4.0",
    "tsx": "^4.19.0",
    "typescript": "^5.8.0"
  }
}
```

Create `server/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "CommonJS",
    "moduleResolution": "Node",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*.ts"],
  "exclude": ["node_modules", "dist"]
}
```

Create `server/jest.config.cjs`:

```javascript
/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  clearMocks: true,
};
```

Create `server/.env.example`:

```dotenv
PORT=8080
GEMINI_API_KEY=replace_with_google_ai_studio_key
GEMINI_MODEL=gemini-4-hydrogen
ATTESTATION_MODE=hmac
APP_ATTEST_SECRET=replace_with_shared_random_secret
REQUEST_TIMEOUT_MS=8000
RATE_LIMIT_PER_MINUTE=15
RATE_LIMIT_PER_DAY=100
```

Create `server/Dockerfile`:

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
EXPOSE 8080
CMD ["node", "dist/index.js"]
```

Run from `server/`:

```bash
npm install
```

Expected: Installs Express, Multer, `@google/genai`, TypeScript, Jest, and Supertest cleanly.

- [ ] **Step 2: Write `server/src/config.ts`**

Create `server/src/config.ts`:

```typescript
export type AttestationMode = 'hmac' | 'disabled';

export interface ServerConfig {
  port: number;
  geminiApiKey: string;
  geminiModel: string;
  attestationMode: AttestationMode;
  appAttestSecret: string;
  requestTimeoutMs: number;
  rateLimitPerMinute: number;
  rateLimitPerDay: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (!raw || raw.trim().length === 0) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid positive integer for ${name}`);
  }
  return parsed;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const modeRaw = (env['ATTESTATION_MODE'] ?? 'hmac').trim().toLowerCase();
  if (modeRaw !== 'hmac' && modeRaw !== 'disabled') {
    throw new Error(`Invalid ATTESTATION_MODE: ${modeRaw}`);
  }

  const appAttestSecret = (env['APP_ATTEST_SECRET'] ?? '').trim();
  if (modeRaw === 'hmac' && appAttestSecret.length < 16) {
    throw new Error('APP_ATTEST_SECRET (at least 16 chars) is required when ATTESTATION_MODE=hmac');
  }

  const geminiApiKey = (env['GEMINI_API_KEY'] ?? '').trim();
  if (geminiApiKey.length === 0) {
    throw new Error('GEMINI_API_KEY is required');
  }

  return {
    port: parsePositiveInt(env['PORT'], 8080, 'PORT'),
    geminiApiKey,
    geminiModel: (env['GEMINI_MODEL'] ?? 'gemini-4-hydrogen').trim() || 'gemini-4-hydrogen',
    attestationMode: modeRaw,
    appAttestSecret,
    requestTimeoutMs: parsePositiveInt(env['REQUEST_TIMEOUT_MS'], 8000, 'REQUEST_TIMEOUT_MS'),
    rateLimitPerMinute: parsePositiveInt(env['RATE_LIMIT_PER_MINUTE'], 15, 'RATE_LIMIT_PER_MINUTE'),
    rateLimitPerDay: parsePositiveInt(env['RATE_LIMIT_PER_DAY'], 100, 'RATE_LIMIT_PER_DAY'),
  };
}
```

- [ ] **Step 3: Write failing tests for `rateLimiter.ts` and `attestation.ts`**

Create `server/src/__tests__/rateLimiter.test.ts`:

```typescript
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
```

Create `server/src/__tests__/attestation.test.ts`:

```typescript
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
```

- [ ] **Step 4: Run tests to verify they fail**

Run from `server/`:

```bash
npm test
```

Expected: FAIL (`Cannot find module '../middleware/rateLimiter'` / `'../middleware/attestation'`).

- [ ] **Step 5: Implement `rateLimiter.ts` and `attestation.ts`**

Create `server/src/middleware/rateLimiter.ts`:

```typescript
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
```

Create `server/src/middleware/attestation.ts`:

```typescript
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
```

- [ ] **Step 6: Run tests and typecheck**

Run from `server/`:

```bash
npm run typecheck && npm test
```

Expected: PASS (`rateLimiter.test.ts` and `attestation.test.ts` pass; `tsc --noEmit` exits 0).

- [ ] **Step 7: Commit**

```bash
git add server/package.json server/package-lock.json server/tsconfig.json server/jest.config.cjs server/.env.example server/Dockerfile server/src/config.ts server/src/middleware/rateLimiter.ts server/src/middleware/attestation.ts server/src/__tests__/rateLimiter.test.ts server/src/__tests__/attestation.test.ts
git commit -m "feat(server): scaffold voice proxy with ephemeral rate limiter and attestation middleware"
```

---

### Task 2: `server/` Memory Upload, Gemini Interactions Extractor & `POST /api/v1/voice-parse` App (TDD)

**Files:**
- Create: `server/src/services/voiceSchema.ts`
- Create: `server/src/services/geminiVoiceExtractor.ts`
- Create: `server/src/middleware/upload.ts`
- Create: `server/src/app.ts`
- Create: `server/src/index.ts`
- Test: `server/src/__tests__/voiceParseRoute.test.ts`

**Interfaces:**
- Consumes: `ServerConfig` (`config.ts`), `createEphemeralRateLimiter` (`rateLimiter.ts`), `AttestationVerifier` (`attestation.ts`)
- Produces: HTTP contract `POST /api/v1/voice-parse` returning `VoiceParseResponse` JSON and `GET /health` returning `{ ok: true, model: string }`

- [ ] **Step 1: Write `server/src/services/voiceSchema.ts` and `server/src/middleware/upload.ts`**

Create `server/src/services/voiceSchema.ts`:

```typescript
export type WireCalcType = 'round_log' | 'sawn_timber' | 'standing_tree';
export type WireUnitSystem = 'imperial' | 'metric';

export interface WireVoiceItem {
  calc_type: WireCalcType;
  wood_species: string;
  unit_system: WireUnitSystem;
  length_ft: number | null;
  length_in: number | null;
  girth_in: number | null;
  width_in: number | null;
  thickness_in: number | null;
  taper_factor: number | null;
  quantity: number | null;
  confidence: number;
}

export interface WireVoiceParseResponse {
  transcript_bn: string;
  translation_en: string;
  items: WireVoiceItem[];
  missing_fields: string[];
  error: string | null;
}

export const VOICE_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    transcript_bn: { type: 'string' },
    translation_en: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          calc_type: { type: 'string', enum: ['round_log', 'sawn_timber', 'standing_tree'] },
          wood_species: { type: 'string' },
          unit_system: { type: 'string', enum: ['imperial', 'metric'] },
          length_ft: { type: ['number', 'null'] },
          length_in: { type: ['number', 'null'] },
          girth_in: { type: ['number', 'null'] },
          width_in: { type: ['number', 'null'] },
          thickness_in: { type: ['number', 'null'] },
          taper_factor: { type: ['number', 'null'] },
          quantity: { type: ['integer', 'null'] },
          confidence: { type: 'number' },
        },
        required: [
          'calc_type',
          'wood_species',
          'unit_system',
          'length_ft',
          'length_in',
          'girth_in',
          'width_in',
          'thickness_in',
          'quantity',
          'confidence',
        ],
      },
    },
    missing_fields: {
      type: 'array',
      items: { type: 'string' },
    },
    error: { type: ['string', 'null'] },
  },
  required: ['transcript_bn', 'translation_en', 'items', 'missing_fields', 'error'],
} as const;

const VALID_CALC_TYPES = new Set<WireCalcType>(['round_log', 'sawn_timber', 'standing_tree']);
const VALID_UNITS = new Set<WireUnitSystem>(['imperial', 'metric']);

function optionalFiniteNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return val;
}

function clampConfidence(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0.5;
  return Math.max(0, Math.min(1, val));
}

export function sanitizeVoiceParseResponse(raw: unknown): WireVoiceParseResponse {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('Invalid JSON root returned by voice model');
  }

  const obj = raw as Record<string, unknown>;
  if (typeof obj['transcript_bn'] !== 'string' || typeof obj['translation_en'] !== 'string') {
    throw new Error('Missing transcript_bn or translation_en');
  }
  if (!Array.isArray(obj['items'])) {
    throw new Error('Missing items array');
  }

  const missingFields = Array.isArray(obj['missing_fields'])
    ? obj['missing_fields'].filter((f): f is string => typeof f === 'string')
    : [];

  const sanitizedItems: WireVoiceItem[] = [];
  for (const entry of obj['items']) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      continue;
    }
    const item = entry as Record<string, unknown>;
    const calcType = item['calc_type'];
    if (typeof calcType !== 'string' || !VALID_CALC_TYPES.has(calcType as WireCalcType)) {
      continue;
    }
    const unitSystem = VALID_UNITS.has(item['unit_system'] as WireUnitSystem)
      ? (item['unit_system'] as WireUnitSystem)
      : 'imperial';

    const quantityRaw = optionalFiniteNumber(item['quantity']);
    const quantity = quantityRaw !== null && Number.isInteger(quantityRaw) && quantityRaw > 0
      ? quantityRaw
      : quantityRaw !== null && quantityRaw > 0
        ? Math.round(quantityRaw)
        : null;

    sanitizedItems.push({
      calc_type: calcType as WireCalcType,
      wood_species:
        typeof item['wood_species'] === 'string' && item['wood_species'].trim().length > 0
          ? item['wood_species'].trim()
          : 'unknown',
      unit_system: unitSystem,
      length_ft: optionalFiniteNumber(item['length_ft']),
      length_in: optionalFiniteNumber(item['length_in']),
      girth_in: optionalFiniteNumber(item['girth_in']),
      width_in: optionalFiniteNumber(item['width_in']),
      thickness_in: optionalFiniteNumber(item['thickness_in']),
      taper_factor: optionalFiniteNumber(item['taper_factor']),
      quantity,
      confidence: clampConfidence(item['confidence']),
    });
  }

  return {
    transcript_bn: obj['transcript_bn'].trim(),
    translation_en: obj['translation_en'].trim(),
    items: sanitizedItems,
    missing_fields: missingFields,
    error: typeof obj['error'] === 'string' ? obj['error'] : null,
  };
}
```

Create `server/src/middleware/upload.ts`:

```typescript
import multer from 'multer';

export const MAX_AUDIO_BYTES = 1 * 1024 * 1024;
export const MAX_DURATION_MS = 15_000;

const MIME_MAP = new Map<string, 'audio/m4a' | 'audio/mp4' | 'audio/wav' | 'audio/webm'>([
  ['audio/m4a', 'audio/m4a'],
  ['audio/x-m4a', 'audio/m4a'],
  ['audio/mp4', 'audio/mp4'],
  ['audio/wav', 'audio/wav'],
  ['audio/x-wav', 'audio/wav'],
  ['audio/wave', 'audio/wav'],
  ['audio/webm', 'audio/webm'],
]);

export function normalizeAudioMimeType(
  rawMime: string | undefined,
): 'audio/m4a' | 'audio/mp4' | 'audio/wav' | 'audio/webm' | null {
  if (!rawMime) return null;
  const base = rawMime.split(';')[0]?.trim().toLowerCase() ?? '';
  return MIME_MAP.get(base) ?? null;
}

export class UnsupportedAudioMimeError extends Error {
  constructor() {
    super('UNSUPPORTED_MIME_TYPE');
    this.name = 'UnsupportedAudioMimeError';
  }
}

export const uploadAudio = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AUDIO_BYTES,
    files: 1,
    fields: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (!normalizeAudioMimeType(file.mimetype)) {
      cb(new UnsupportedAudioMimeError());
      return;
    }
    cb(null, true);
  },
});
```

- [ ] **Step 2: Write `server/src/services/geminiVoiceExtractor.ts`**

Create `server/src/services/geminiVoiceExtractor.ts`:

```typescript
import { GoogleGenAI } from '@google/genai';
import {
  sanitizeVoiceParseResponse,
  VOICE_RESPONSE_JSON_SCHEMA,
  type WireVoiceParseResponse,
} from './voiceSchema';

export class UpstreamTimeoutError extends Error {
  constructor(message = 'UPSTREAM_TIMEOUT') {
    super(message);
    this.name = 'UpstreamTimeoutError';
  }
}

export class UpstreamModelError extends Error {
  constructor(message = 'UPSTREAM_MODEL_ERROR') {
    super(message);
    this.name = 'UpstreamModelError';
  }
}

export interface VoiceExtractionInput {
  audioBuffer: Buffer;
  mimeType: 'audio/m4a' | 'audio/mp4' | 'audio/wav' | 'audio/webm';
  languageHint: string;
}

export interface VoiceExtractor {
  extract(input: VoiceExtractionInput): Promise<WireVoiceParseResponse>;
}

const SYSTEM_INSTRUCTION = [
  'You transcribe timber yard measurements spoken in Bengali or mixed Bengali/English (Benglish).',
  'Never perform CFT or CBM arithmetic.',
  'Extract transcript_bn, natural English translation_en, and structured measurement items.',
  'For metric speech (metres/cm), keep unit_system="metric" and still put length in length_ft (converted: m / 0.3048) and girth/width/thickness in inches (cm / 2.54) if clearly stated, OR set missing_fields for any unclear dimensions.',
  'If audio is unclear or unintelligible, return items: [], confidence < 0.50 on partial guesses, and populate missing_fields.',
].join(' ');

export class GeminiVoiceExtractor implements VoiceExtractor {
  private readonly client: GoogleGenAI;

  constructor(
    apiKey: string,
    private readonly model = 'gemini-4-hydrogen',
    private readonly timeoutMs = 8000,
    clientOverride?: GoogleGenAI,
  ) {
    this.client = clientOverride ?? new GoogleGenAI({ apiKey });
  }

  async extract(input: VoiceExtractionInput): Promise<WireVoiceParseResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const base64Audio = input.audioBuffer.toString('base64');
      const interaction = await this.client.interactions.create(
        {
          model: this.model,
          store: false,
          system_instruction: SYSTEM_INSTRUCTION,
          input: [
            {
              type: 'text',
              text: `Language hint: ${input.languageHint}. Transcribe and extract timber measurements strictly matching the JSON schema.`,
            },
            {
              type: 'audio',
              data: base64Audio,
              mime_type: input.mimeType,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: VOICE_RESPONSE_JSON_SCHEMA as unknown as { [k: string]: unknown },
          },
        },
        { signal: controller.signal },
      );

      const text = interaction.output_text;
      if (!text) {
        throw new UpstreamModelError('Empty model output');
      }

      const parsedJson = JSON.parse(text) as unknown;
      return sanitizeVoiceParseResponse(parsedJson);
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof Error && (err.name === 'AbortError' || err.message.toLowerCase().includes('abort')))
      ) {
        throw new UpstreamTimeoutError();
      }
      if (err instanceof UpstreamTimeoutError || err instanceof UpstreamModelError) {
        throw err;
      }
      throw new UpstreamModelError();
    } finally {
      clearTimeout(timer);
    }
  }
}
```

- [ ] **Step 3: Write failing Supertest integration tests in `server/src/__tests__/voiceParseRoute.test.ts`**

Create `server/src/__tests__/voiceParseRoute.test.ts`:

```typescript
import request from 'supertest';
import { createApp } from '../app';
import { NoopAttestVerifier } from '../middleware/attestation';
import { GeminiVoiceExtractor, UpstreamModelError, UpstreamTimeoutError, type VoiceExtractor } from '../services/geminiVoiceExtractor';
import type { WireVoiceParseResponse } from '../services/voiceSchema';

const SAMPLE_VALID_RESPONSE: WireVoiceParseResponse = {
  transcript_bn: 'গোল কাঠ লম্বা দশ ফুট বেড় চল্লিশ ইঞ্চি দুই পিস',
  translation_en: 'Round wood, length 10 feet, girth 40 inches, 2 pieces',
  items: [
    {
      calc_type: 'round_log',
      wood_species: 'unknown',
      unit_system: 'imperial',
      length_ft: 10,
      length_in: 0,
      girth_in: 40,
      width_in: null,
      thickness_in: null,
      taper_factor: 1.0,
      quantity: 2,
      confidence: 0.96,
    },
  ],
  missing_fields: [],
  error: null,
};

describe('POST /api/v1/voice-parse', () => {
  it('GET /health returns ok and model name', async () => {
    const extractor: VoiceExtractor = { extract: jest.fn() };
    const { app, shutdown } = createApp({
      model: 'gemini-4-hydrogen',
      extractor,
      attestationVerifier: new NoopAttestVerifier(),
    });
    try {
      const res = await request(app).get('/health').expect(200);
      expect(res.body).toEqual({ ok: true, model: 'gemini-4-hydrogen' });
    } finally {
      shutdown();
    }
  });

  it('rejects missing audio and unsupported MIME types with 400', async () => {
    const extractor: VoiceExtractor = { extract: jest.fn() };
    const { app, shutdown } = createApp({
      model: 'gemini-4-hydrogen',
      extractor,
      attestationVerifier: new NoopAttestVerifier(),
    });
    try {
      await request(app).post('/api/v1/voice-parse').expect(400);
      await request(app)
        .post('/api/v1/voice-parse')
        .attach('audio', Buffer.from('not-audio'), {
          filename: 'note.txt',
          contentType: 'text/plain',
        })
        .expect(400);
    } finally {
      shutdown();
    }
  });

  it('rejects files exceeding 1 MB or duration_ms > 15000 with 413', async () => {
    const extractor: VoiceExtractor = { extract: jest.fn() };
    const { app, shutdown } = createApp({
      model: 'gemini-4-hydrogen',
      extractor,
      attestationVerifier: new NoopAttestVerifier(),
    });
    try {
      const oversized = Buffer.alloc(1 * 1024 * 1024 + 10, 1);
      await request(app)
        .post('/api/v1/voice-parse')
        .attach('audio', oversized, { filename: 'big.m4a', contentType: 'audio/m4a' })
        .expect(413);

      await request(app)
        .post('/api/v1/voice-parse')
        .field('duration_ms', '16500')
        .attach('audio', Buffer.from('abc'), { filename: 'clip.m4a', contentType: 'audio/m4a' })
        .expect(413);
    } finally {
      shutdown();
    }
  });

  it('returns validated JSON, calls Interactions with store:false, and zeros audio buffer', async () => {
    let observedBufferSnapshot: Buffer | null = null;
    const mockCreate = jest.fn().mockImplementation(async (params: unknown) => {
      expect((params as { model: string; store: boolean }).model).toBe('gemini-4-hydrogen');
      expect((params as { store: boolean }).store).toBe(false);
      return { output_text: JSON.stringify(SAMPLE_VALID_RESPONSE) };
    });

    const geminiExtractor = new GeminiVoiceExtractor(
      'fake-key',
      'gemini-4-hydrogen',
      8000,
      { interactions: { create: mockCreate } } as never,
    );

    const wrappingExtractor: VoiceExtractor = {
      async extract(input) {
        observedBufferSnapshot = input.audioBuffer;
        return geminiExtractor.extract(input);
      },
    };

    const { app, shutdown } = createApp({
      model: 'gemini-4-hydrogen',
      extractor: wrappingExtractor,
      attestationVerifier: new NoopAttestVerifier(),
    });

    try {
      const res = await request(app)
        .post('/api/v1/voice-parse')
        .field('language_hint', 'bn')
        .field('duration_ms', '4200')
        .attach('audio', Buffer.from('fake-aac-audio-bytes'), {
          filename: 'clip.m4a',
          contentType: 'audio/m4a',
        })
        .expect(200);

      expect(res.body).toEqual(SAMPLE_VALID_RESPONSE);
      expect(mockCreate).toHaveBeenCalledTimes(1);
      // Buffer must be zeroed immediately after route completes
      expect(observedBufferSnapshot).not.toBeNull();
      expect(observedBufferSnapshot!.every((byte) => byte === 0)).toBe(true);
    } finally {
      shutdown();
    }
  });

  it('maps UpstreamTimeoutError to 504 and UpstreamModelError to 502', async () => {
    const timeoutApp = createApp({
      model: 'gemini-4-hydrogen',
      extractor: {
        extract: jest.fn().mockRejectedValue(new UpstreamTimeoutError()),
      },
      attestationVerifier: new NoopAttestVerifier(),
    });

    try {
      await request(timeoutApp.app)
        .post('/api/v1/voice-parse')
        .attach('audio', Buffer.from('abc'), { filename: 'clip.wav', contentType: 'audio/wav' })
        .expect(504);
    } finally {
      timeoutApp.shutdown();
    }

    const badGwApp = createApp({
      model: 'gemini-4-hydrogen',
      extractor: {
        extract: jest.fn().mockRejectedValue(new UpstreamModelError()),
      },
      attestationVerifier: new NoopAttestVerifier(),
    });

    try {
      await request(badGwApp.app)
        .post('/api/v1/voice-parse')
        .attach('audio', Buffer.from('abc'), { filename: 'clip.webm', contentType: 'audio/webm' })
        .expect(502);
    } finally {
      badGwApp.shutdown();
    }
  });
});
```

- [ ] **Step 4: Run test to verify failure**

Run from `server/`:

```bash
npm test
```

Expected: FAIL (`Cannot find module '../app'`).

- [ ] **Step 5: Implement `server/src/app.ts` and `server/src/index.ts`**

Create `server/src/app.ts`:

```typescript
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
        const languageHint =
          typeof rawHint === 'string' && rawHint.trim().length > 0 ? rawHint.trim() : 'bn';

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
```

Create `server/src/index.ts`:

```typescript
import { createApp } from './app';
import { loadServerConfig } from './config';
import { HmacAppAttestVerifier, NoopAttestVerifier } from './middleware/attestation';
import { GeminiVoiceExtractor } from './services/geminiVoiceExtractor';

const config = loadServerConfig();

const verifier =
  config.attestationMode === 'hmac'
    ? new HmacAppAttestVerifier(config.appAttestSecret)
    : new NoopAttestVerifier();

const extractor = new GeminiVoiceExtractor(
  config.geminiApiKey,
  config.geminiModel,
  config.requestTimeoutMs,
);

const { app, shutdown } = createApp({
  model: config.geminiModel,
  extractor,
  attestationVerifier: verifier,
  rateLimitPerMinute: config.rateLimitPerMinute,
  rateLimitPerDay: config.rateLimitPerDay,
});

const server = app.listen(config.port, () => {
  process.stdout.write(`Voice proxy listening on port ${config.port}\n`);
});

function handleSignal() {
  shutdown();
  server.close(() => process.exit(0));
}

process.on('SIGINT', handleSignal);
process.on('SIGTERM', handleSignal);
```

- [ ] **Step 6: Run full `server/` typecheck and tests**

Run from `server/`:

```bash
npm run typecheck && npm test
```

Expected: PASS (all 3 test suites in `server/` pass, `tsc --noEmit` exits 0).

- [ ] **Step 7: Commit**

```bash
git add server/src/services/voiceSchema.ts server/src/services/geminiVoiceExtractor.ts server/src/middleware/upload.ts server/src/app.ts server/src/index.ts server/src/__tests__/voiceParseRoute.test.ts
git commit -m "feat(server): implement stateless Gemini Interactions voice-parse endpoint"
```

---

### Task 3: Mobile Packages, Android Permissions (`app.json`), Theme Amber Tokens & Bilingual i18n Keys

**Files:**
- Modify: `mobile/package.json` (and `mobile/package-lock.json`)
- Modify: `mobile/app.json`
- Modify: `mobile/src/theme/tokens.ts`
- Modify: `mobile/src/i18n/locales/en.json`
- Modify: `mobile/src/i18n/locales/bn.json`

**Interfaces:**
- Produces:
  - `ThemeColors` extended with `warning: string` and `warningSurface: string`
  - Complete `voice.*` translation namespace in `en.json` and `bn.json`

- [ ] **Step 1: Install Expo voice & connectivity packages in `mobile/`**

Run from `mobile/`:

```bash
npx expo install expo-audio expo-file-system expo-speech-recognition @react-native-community/netinfo
```

Expected: Updates `mobile/package.json` and `mobile/package-lock.json` with Expo SDK 58 compatible versions.

- [ ] **Step 2: Configure `RECORD_AUDIO` and plugins in `mobile/app.json`**

Edit `mobile/app.json` lines 13–41:
- Set `"permissions": ["android.permission.RECORD_AUDIO"]`.
- Add `"expo-audio"` and `"expo-speech-recognition"` plugins:

```json
    "android": {
      "package": "com.woodcalculator.app",
      "permissions": [
        "android.permission.RECORD_AUDIO"
      ],
      "adaptiveIcon": {
        "backgroundColor": "#E6F4FE",
        "foregroundImage": "./assets/images/android-icon-foreground.png",
        "backgroundImage": "./assets/images/android-icon-background.png",
        "monochromeImage": "./assets/images/android-icon-monochrome.png"
      },
      "predictiveBackGestureEnabled": false
    },
```

and under `"plugins"`:

```json
      "expo-sqlite",
      "expo-sharing",
      [
        "expo-audio",
        {
          "microphonePermission": "Allow Wood CFT Calculator to record timber measurements by voice.",
          "enableBackgroundPlayback": false,
          "enableBackgroundRecording": false
        }
      ],
      [
        "expo-speech-recognition",
        {
          "microphonePermission": "Allow Wood CFT Calculator to recognize spoken measurements offline.",
          "speechRecognitionPermission": "Allow Wood CFT Calculator to convert spoken measurements to text.",
          "androidSpeechServicePackages": [
            "com.google.android.as",
            "com.google.android.googlequicksearchbox"
          ]
        }
      ]
```

- [ ] **Step 3: Add `warning` & `warningSurface` to `mobile/src/theme/tokens.ts`**

Edit `mobile/src/theme/tokens.ts`:
- Add `warning: string;` and `warningSurface: string;` to `ThemeColors`.
- Add to `LIGHT_COLORS`: `warning: '#B45309', warningSurface: '#FEF3C7',`
- Add to `DARK_COLORS`: `warning: '#F59E0B', warningSurface: '#3B2806',`

- [ ] **Step 4: Add `voice` keys to `mobile/src/i18n/locales/en.json` and `mobile/src/i18n/locales/bn.json`**

Append a top-level `"voice"` object inside `mobile/src/i18n/locales/en.json`:

```json
  "voice": {
    "actions": {
      "micButton": "Voice Input",
      "stopAndParse": "Stop & Parse",
      "cancel": "Cancel",
      "confirmAdd": "Confirm & Add to Lot",
      "confirmReviewed": "Mark Values Accurate",
      "tryAgain": "Try Again",
      "enterManually": "Enter Manually",
      "retry": "Retry",
      "useOffline": "Use Offline Speech",
      "openSettings": "Open App Settings",
      "downloadPack": "Download Bengali Pack"
    },
    "status": {
      "listening": "Listening ({{elapsed}} / 15s)...",
      "listeningOffline": "Listening on device...",
      "processing": "Parsing spoken measurements...",
      "offlineBanner": "Offline mode: using device speech recognizer",
      "proxyNotConfigured": "Voice server URL is not configured. Using offline speech recognizer."
    },
    "sheet": {
      "title": "Confirm Spoken Measurements",
      "sourceOnline": "Online AI",
      "sourceOffline": "Offline Speech",
      "transcriptBn": "Bengali Transcript",
      "translationEn": "English Translation",
      "itemLabel": "Item {{index}}",
      "needsReview": "Needs review",
      "reviewed": "Reviewed",
      "reviewLockNote": "Amber fields have low confidence or missing details. Review or edit them before adding.",
      "confidenceTag": "Confidence {{percent}}%"
    },
    "errors": {
      "permissionTitle": "Microphone permission needed",
      "permissionMessage": "Allow microphone access to dictate timber measurements in Bengali. Manual keypad entry always works without permission.",
      "unintelligible": "Could not parse measurements clearly. Try speaking closer to the mic or enter manually.",
      "rateLimited": "Daily or minute voice limit reached. Try offline speech or manual keypad.",
      "timeout": "Voice server took too long to respond (>8s). Retry, use offline speech, or enter manually.",
      "serverFailed": "Could not reach voice parser. Retry, use offline speech, or enter manually.",
      "offlinePackMissing": "Offline Bengali speech pack is missing on this device. Install it in Google Speech settings or enter manually.",
      "speechFailed": "Device speech recognition could not capture audio. Try again or enter manually."
    }
  }
```

Append the matching `"voice"` object inside `mobile/src/i18n/locales/bn.json`:

```json
  "voice": {
    "actions": {
      "micButton": "ভয়েস ইনপুট",
      "stopAndParse": "থামুন ও বিশ্লেষণ করুন",
      "cancel": "বাতিল",
      "confirmAdd": "নিশ্চিত করে লটে যোগ করুন",
      "confirmReviewed": "মান সঠিক হিসেবে নিশ্চিত করুন",
      "tryAgain": "আবার চেষ্টা করুন",
      "enterManually": "ম্যানুয়ালি লিখুন",
      "retry": "আবার চেষ্টা",
      "useOffline": "অফলাইন স্পিচ ব্যবহার করুন",
      "openSettings": "অ্যাপ সেটিংস খুলুন",
      "downloadPack": "বাংলা প্যাক ডাউনলোড করুন"
    },
    "status": {
      "listening": "শুনছি ({{elapsed}} / ১৫ সেঃ)...",
      "listeningOffline": "ডিভাইসে কথা শোনা হচ্ছে...",
      "processing": "কথার পরিমাপ বিশ্লেষণ করা হচ্ছে...",
      "offlineBanner": "অফলাইন মোড: ডিভাইসের স্পিচ রেকগনাইজার ব্যবহৃত হচ্ছে",
      "proxyNotConfigured": "ভয়েস সার্ভার সেট করা নেই। অফলাইন স্পিচ ব্যবহৃত হচ্ছে।"
    },
    "sheet": {
      "title": "মৌখিক পরিমাপ নিশ্চিত করুন",
      "sourceOnline": "অনলাইন এআই",
      "sourceOffline": "অফলাইন স্পিচ",
      "transcriptBn": "বাংলা ট্রান্সক্রিপ্ট",
      "translationEn": "ইংরেজি অনুবাদ",
      "itemLabel": "আইটেম {{index}}",
      "needsReview": "যাচাই প্রয়োজন",
      "reviewed": "যাচাইকৃত",
      "reviewLockNote": "হলুদ ঘরগুলোতে আত্মবিশ্বাস কম বা তথ্য অসম্পূর্ণ। যোগ করার আগে যাচাই বা সম্পাদনা করুন।",
      "confidenceTag": "নির্ভুলতা {{percent}}%"
    },
    "errors": {
      "permissionTitle": "মাইক্রোফোন অনুমতি প্রয়োজন",
      "permissionMessage": "বাংলায় কাঠের মাপ বলার জন্য মাইক্রোফোন অনুমতি দিন। অনুমতি ছাড়াও ম্যানুয়াল ক্যালকুলেটর সবসময় কাজ করে।",
      "unintelligible": "পরিমাপ স্পষ্টভাবে বোঝা যায়নি। মাইকের কাছে কথা বলুন অথবা ম্যানুয়ালি লিখুন।",
      "rateLimited": "ভয়েস ব্যবহারের সীমা পূর্ণ হয়েছে। অফলাইন স্পিচ বা ম্যানুয়াল কীপ্যাড ব্যবহার করুন।",
      "timeout": "সার্ভার সাড়া দিতে দেরি করেছে (>৮ সেঃ)। আবার চেষ্টা করুন, অফলাইন স্পিচ বা ম্যানুয়ালি লিখুন।",
      "serverFailed": "ভয়েস সার্ভারে সংযোগ করা যায়নি। আবার চেষ্টা করুন বা ম্যানুয়ালি লিখুন।",
      "offlinePackMissing": "এই ডিভাইসে অফলাইন বাংলা স্পিচ প্যাক নেই। গুগল স্পিচ সেটিংস থেকে ডাউনলোড করুন বা ম্যানুয়ালি লিখুন।",
      "speechFailed": "ডিভাইস স্পিচ রেকগনিশন ব্যর্থ হয়েছে। আবার চেষ্টা করুন বা ম্যানুয়ালি লিখুন।"
    }
  }
```

- [ ] **Step 5: Run `mobile/` typecheck & i18n parity tests**

Run from `mobile/`:

```bash
npm run typecheck && npm test
```

Expected: PASS (0 TypeScript errors; all 20 existing suites including `i18n.test.ts` pass).

- [ ] **Step 6: Commit**

```bash
git add mobile/package.json mobile/package-lock.json mobile/app.json mobile/src/theme/tokens.ts mobile/src/i18n/locales/en.json mobile/src/i18n/locales/bn.json
git commit -m "feat(voice): install Expo voice deps, RECORD_AUDIO config, amber tokens, and EN/BN voice keys"
```

---

### Task 4: Pure Voice Contract Validator, Species Matcher & Local Bengali Parser (TDD)

**Files:**
- Create: `mobile/src/features/voice/voiceContract.ts`
- Create: `mobile/src/features/voice/localBengaliParser.ts`
- Test: `mobile/src/features/voice/__tests__/voiceContract.test.ts`
- Test: `mobile/src/features/voice/__tests__/localBengaliParser.test.ts`

**Interfaces:**
- Consumes:
  - `CalcType`, `UnitSystem`, `CALC_BOUNDS`, `DEFAULT_TAPER_FACTOR`, `feetInchesToFeet`, `metersCmToFeet`, `metersCmToInches`, `roundDecimal`, `validateCalcInput` from `../../domain/math`
  - `WoodSpecies` from `../../db/types`
  - `createEmptyMeasurementDraft`, `evaluateMeasurementForm`, `lotItemToFormDraft`, `type MeasurementFormDraft`, `type MeasurementFormField` from `../calculator/calculatorForm`
- Produces:
  - `VoiceParseResponse`, `VoiceParsedItemDraft`, `VoiceNormalizedSession`, `normalizeVoiceResponse(response, speciesList, defaultUnitSystem)`
  - `parseBengaliTranscript(transcript, speciesList, defaultUnitSystem)`

- [ ] **Step 1: Write failing unit tests for `voiceContract.ts` and `localBengaliParser.ts`**

Create `mobile/src/features/voice/__tests__/voiceContract.test.ts`:

```typescript
import type { WoodSpecies } from '../../../db';
import { normalizeVoiceResponse, type VoiceParseResponse } from '../voiceContract';

const MOCK_SPECIES: WoodSpecies[] = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1800, isFavorite: true },
  { id: 2, nameEn: 'Mahogany', nameBn: 'মেহগনি', defaultRatePerCft: 950, isFavorite: false },
];

describe('normalizeVoiceResponse', () => {
  it('computes exact Hoppus CFT locally (40 in x 10 ft x 2 pcs) and unlocks confident valid items', () => {
    const response: VoiceParseResponse = {
      transcript_bn: 'গোল কাঠ লম্বা দশ ফুট বেড় চল্লিশ ইঞ্চি দুই পিস',
      translation_en: 'Round wood, length 10 feet, girth 40 inches, 2 pieces',
      items: [
        {
          calc_type: 'round_log',
          wood_species: 'সেগুন',
          unit_system: 'imperial',
          length_ft: 10,
          length_in: 0,
          girth_in: 40,
          width_in: null,
          thickness_in: null,
          taper_factor: 1.0,
          quantity: 2,
          confidence: 0.96,
        },
      ],
      missing_fields: [],
      error: null,
    };

    const session = normalizeVoiceResponse(response, MOCK_SPECIES, 'imperial');
    expect(session.unintelligible).toBe(false);
    expect(session.items).toHaveLength(1);
    const item = session.items[0]!;
    expect(item.needsReview).toBe(false);
    expect(item.draft.woodSpeciesId).toBe(1);
    expect(item.draft.ratePerCft).toBe('1800');
    expect(item.evaluation.valid).toBe(true);
    if (item.evaluation.valid) {
      expect(item.evaluation.result.unitCft).toBeCloseTo(6.9444, 3);
      expect(item.evaluation.result.totalCft).toBeCloseTo(13.8888, 3);
      expect(item.evaluation.lotItemInput.inputSource).toBe('voice');
      expect(item.evaluation.lotItemInput.rawTranscript).toBe(response.transcript_bn);
    }
  });

  it('flags confidence < 0.75 or missing_fields with needsReview and highlights uncertain fields', () => {
    const response: VoiceParseResponse = {
      transcript_bn: 'চিরাই কাঠ দশ ফুট',
      translation_en: 'Sawn timber 10 feet',
      items: [
        {
          calc_type: 'sawn_timber',
          wood_species: 'unknown',
          unit_system: 'imperial',
          length_ft: 10,
          length_in: 0,
          girth_in: null,
          width_in: 6,
          thickness_in: 2,
          taper_factor: null,
          quantity: 1,
          confidence: 0.68,
        },
      ],
      missing_fields: ['width_in'],
      error: null,
    };

    const session = normalizeVoiceResponse(response, MOCK_SPECIES, 'imperial');
    expect(session.unintelligible).toBe(false);
    expect(session.items[0]!.needsReview).toBe(true);
    expect(session.items[0]!.uncertainFields).toContain('widthInput');
  });

  it('marks unintelligible when items is empty or every item has confidence < 0.50', () => {
    const lowConf: VoiceParseResponse = {
      transcript_bn: 'হ্যালো করাতকল',
      translation_en: 'Hello sawmill',
      items: [
        {
          calc_type: 'round_log',
          wood_species: 'unknown',
          unit_system: 'imperial',
          length_ft: 10,
          length_in: 0,
          girth_in: 40,
          width_in: null,
          thickness_in: null,
          taper_factor: 1.0,
          quantity: 1,
          confidence: 0.42,
        },
      ],
      missing_fields: ['girth_in'],
      error: null,
    };

    const session = normalizeVoiceResponse(lowConf, MOCK_SPECIES, 'imperial');
    expect(session.unintelligible).toBe(true);
    expect(session.transcriptBn).toBe('হ্যালো করাতকল');
  });

  it('flags out-of-bounds dimensions from voice output via evaluateMeasurementForm', () => {
    const outOfRange: VoiceParseResponse = {
      transcript_bn: 'গোল কাঠ লম্বা ৫০০ ফুট বেড় চল্লিশ ইঞ্চি',
      translation_en: 'Round wood length 500 ft girth 40 in',
      items: [
        {
          calc_type: 'round_log',
          wood_species: 'unknown',
          unit_system: 'imperial',
          length_ft: 500,
          length_in: 0,
          girth_in: 40,
          width_in: null,
          thickness_in: null,
          taper_factor: 1.0,
          quantity: 1,
          confidence: 0.91,
        },
      ],
      missing_fields: [],
      error: null,
    };

    const session = normalizeVoiceResponse(outOfRange, MOCK_SPECIES, 'imperial');
    expect(session.items[0]!.evaluation.valid).toBe(false);
    expect(session.items[0]!.needsReview).toBe(true);
    expect(session.items[0]!.uncertainFields).toContain('lengthMajor');
  });
});
```

Create `mobile/src/features/voice/__tests__/localBengaliParser.test.ts`:

```typescript
import type { WoodSpecies } from '../../../db';
import { parseBengaliTranscript } from '../localBengaliParser';

const MOCK_SPECIES: WoodSpecies[] = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1800, isFavorite: true },
  { id: 2, nameEn: 'Sal', nameBn: 'শাল', defaultRatePerCft: 1200, isFavorite: false },
];

describe('parseBengaliTranscript', () => {
  it('parses the canonical Bengali round log phrase with spoken words', () => {
    const res = parseBengaliTranscript(
      'গোল কাঠ লম্বা দশ ফুট বেড় চল্লিশ ইঞ্চি দুই পিস',
      MOCK_SPECIES,
      'imperial',
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      calc_type: 'round_log',
      unit_system: 'imperial',
      length_ft: 10,
      length_in: 0,
      girth_in: 40,
      quantity: 2,
    });
    expect(res.items[0]!.confidence).toBeGreaterThanOrEqual(0.75);
  });

  it('parses Bengali numerals, fractions (সাড়ে), and species name for sawn timber', () => {
    const res = parseBengaliTranscript(
      'সেগুন চিরাই লম্বা সাড়ে দশ ফুট চওড়া ৬ ইঞ্চি পুরু ২ ইঞ্চি ৪ পিস',
      MOCK_SPECIES,
      'imperial',
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      calc_type: 'sawn_timber',
      wood_species: 'Segun',
      length_ft: 10,
      length_in: 6,
      width_in: 6,
      thickness_in: 2,
      quantity: 4,
    });
  });

  it('parses mixed Benglish standing tree phrase', () => {
    const res = parseBengaliTranscript(
      'শাল গাছ height 15 ft girth 48 inch 1 piece',
      MOCK_SPECIES,
      'imperial',
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      calc_type: 'standing_tree',
      wood_species: 'Sal',
      length_ft: 15,
      girth_in: 48,
      quantity: 1,
    });
  });

  it('converts metric speech into canonical imperial dims with unit_system=metric', () => {
    const res = parseBengaliTranscript(
      'গোল কাঠ লম্বা 3 মিটার বেড় 100 সেমি 1 পিস',
      MOCK_SPECIES,
      'metric',
    );
    expect(res.items[0]!.unit_system).toBe('metric');
    expect(res.items[0]!.length_ft).toBeCloseTo(3 / 0.3048, 2);
    expect(res.items[0]!.girth_in).toBeCloseTo(100 / 2.54, 2);
  });

  it('splits multi-item utterances with এবং and handles unintelligible speech gracefully', () => {
    const multi = parseBengaliTranscript(
      'গোল কাঠ লম্বা ১০ ফুট বেড় ৪০ ইঞ্চি ২ পিস এবং চিরাই কাঠ লম্বা ৮ ফুট চওড়া ৫ ইঞ্চি পুরু ২ ইঞ্চি ৩ পিস',
      MOCK_SPECIES,
      'imperial',
    );
    expect(multi.items).toHaveLength(2);
    expect(multi.items[0]!.calc_type).toBe('round_log');
    expect(multi.items[1]!.calc_type).toBe('sawn_timber');

    const empty = parseBengaliTranscript('হ্যালো কেমন আছেন', MOCK_SPECIES, 'imperial');
    expect(empty.items.length === 0 || empty.items[0]!.confidence < 0.5).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run from `mobile/`:

```bash
npx jest src/features/voice/__tests__/voiceContract.test.ts src/features/voice/__tests__/localBengaliParser.test.ts
```

Expected: FAIL (modules do not exist yet).

- [ ] **Step 3: Implement `mobile/src/features/voice/voiceContract.ts`**

Create `mobile/src/features/voice/voiceContract.ts`:

```typescript
import type { WoodSpecies } from '../../db';
import {
  type CalcType,
  feetToMeters,
  inchesToCm,
  roundDecimal,
  type UnitSystem,
} from '../../domain/math';
import {
  createEmptyMeasurementDraft,
  evaluateMeasurementForm,
  type MeasurementFormDraft,
  type MeasurementFormEvaluation,
  type MeasurementFormField,
} from '../calculator/calculatorForm';

export interface VoiceWireItem {
  calc_type: CalcType;
  wood_species: string;
  unit_system: UnitSystem;
  length_ft: number | null;
  length_in: number | null;
  girth_in: number | null;
  width_in: number | null;
  thickness_in: number | null;
  taper_factor?: number | null;
  quantity: number | null;
  confidence: number;
}

export interface VoiceParseResponse {
  transcript_bn: string;
  translation_en: string;
  items: VoiceWireItem[];
  missing_fields: string[];
  error: string | null;
}

export interface VoiceParsedItemDraft {
  id: string;
  draft: MeasurementFormDraft;
  confidence: number;
  uncertainFields: MeasurementFormField[];
  needsReview: boolean;
  reviewedByUser: boolean;
  evaluation: MeasurementFormEvaluation;
}

export interface VoiceNormalizedSession {
  transcriptBn: string;
  translationEn: string;
  items: VoiceParsedItemDraft[];
  unintelligible: boolean;
  error: string | null;
}

const SPECIES_ALIASES: Record<string, string[]> = {
  segun: ['segun', 'teak', 'সেগুন'],
  mahogany: ['mahogany', 'মেহগনি', 'মেহাগনি'],
  sal: ['sal', 'শাল'],
  gamhar: ['gamhar', 'gamar', 'গামার'],
  mango: ['mango', 'aam', 'আম'],
  acacia: ['acacia', 'akashi', 'babla', 'আকাশমণি', 'আকাশি', 'বাবলা'],
};

export function matchWoodSpecies(
  spokenSpecies: string | null | undefined,
  speciesList: ReadonlyArray<WoodSpecies>,
): WoodSpecies | null {
  if (!spokenSpecies) return null;
  const query = spokenSpecies.trim().toLowerCase();
  if (!query || query === 'unknown') return null;

  for (const species of speciesList) {
    if (species.nameEn.toLowerCase() === query || species.nameBn.toLowerCase() === query) {
      return species;
    }
  }

  for (const species of speciesList) {
    const enLower = species.nameEn.toLowerCase();
    const bnLower = species.nameBn.toLowerCase();
    const aliases = SPECIES_ALIASES[enLower] ?? [];
    if (
      aliases.some((alias) => query.includes(alias)) ||
      query.includes(enLower) ||
      query.includes(bnLower)
    ) {
      return species;
    }
  }

  return null;
}

const MISSING_FIELD_MAP: Record<string, MeasurementFormField[]> = {
  length_ft: ['lengthMajor'],
  length_in: ['lengthMinor'],
  girth_in: ['girthMinor'],
  width_in: ['widthInput'],
  thickness_in: ['thicknessInput'],
  taper_factor: ['taperFactor'],
  quantity: ['quantity'],
};

function mapMissingFields(missingFields: string[]): MeasurementFormField[] {
  const result = new Set<MeasurementFormField>();
  for (const raw of missingFields) {
    const mapped = MISSING_FIELD_MAP[raw];
    if (mapped) {
      for (const field of mapped) {
        result.add(field);
      }
    }
  }
  return Array.from(result);
}

function wireItemToFormDraft(
  wire: VoiceWireItem,
  speciesList: ReadonlyArray<WoodSpecies>,
  fallbackUnitSystem: UnitSystem,
): MeasurementFormDraft {
  const unitSystem: UnitSystem = wire.unit_system === 'metric' ? 'metric' : fallbackUnitSystem;
  const matchedSpecies = matchWoodSpecies(wire.wood_species, speciesList);

  const totalLengthFt =
    wire.length_ft !== null && Number.isFinite(wire.length_ft)
      ? wire.length_ft + (wire.length_in && Number.isFinite(wire.length_in) ? wire.length_in / 12 : 0)
      : null;

  let lengthMajor = '';
  let lengthMinor = '';
  if (totalLengthFt !== null) {
    if (unitSystem === 'metric') {
      lengthMajor = String(roundDecimal(feetToMeters(totalLengthFt), 2));
    } else if (wire.length_in && Number.isFinite(wire.length_in) && wire.length_in > 0 && wire.length_ft !== null) {
      lengthMajor = String(Math.trunc(wire.length_ft));
      lengthMinor = String(roundDecimal(wire.length_in, 2));
    } else {
      lengthMajor = String(roundDecimal(totalLengthFt, 2));
    }
  }

  const formatCrossSection = (inches: number | null): string => {
    if (inches === null || !Number.isFinite(inches)) return '';
    return unitSystem === 'metric'
      ? String(roundDecimal(inchesToCm(inches), 1))
      : String(roundDecimal(inches, 2));
  };

  return createEmptyMeasurementDraft(wire.calc_type, unitSystem, {
    lengthMajor,
    lengthMinor,
    girthMajor: '',
    girthMinor: formatCrossSection(wire.girth_in),
    widthInput: formatCrossSection(wire.width_in),
    thicknessInput: formatCrossSection(wire.thickness_in),
    taperFactor:
      wire.calc_type === 'standing_tree' && wire.taper_factor && Number.isFinite(wire.taper_factor)
        ? wire.taper_factor.toFixed(2)
        : '1.00',
    quantity: wire.quantity && wire.quantity > 0 ? String(Math.round(wire.quantity)) : '1',
    ratePerCft:
      matchedSpecies && matchedSpecies.defaultRatePerCft > 0
        ? String(matchedSpecies.defaultRatePerCft)
        : '',
    woodSpeciesId: matchedSpecies?.id ?? null,
  });
}

export function evaluateVoiceItemDraft(
  base: Pick<VoiceParsedItemDraft, 'id' | 'draft' | 'confidence' | 'uncertainFields' | 'reviewedByUser'>,
  transcriptBn: string,
): VoiceParsedItemDraft {
  const evaluation = evaluateMeasurementForm(base.draft, {
    inputSource: 'voice',
    rawTranscript: transcriptBn,
  });

  const errorFields = evaluation.valid
    ? []
    : (Object.keys(evaluation.fieldErrors) as MeasurementFormField[]);
  const combinedUncertain = Array.from(new Set([...base.uncertainFields, ...errorFields]));

  const needsReview =
    !evaluation.valid ||
    (!base.reviewedByUser && (base.confidence < 0.75 || combinedUncertain.length > 0));

  return {
    ...base,
    uncertainFields: combinedUncertain,
    needsReview,
    evaluation,
  };
}

export function normalizeVoiceResponse(
  response: VoiceParseResponse,
  speciesList: ReadonlyArray<WoodSpecies>,
  defaultUnitSystem: UnitSystem,
): VoiceNormalizedSession {
  const transcriptBn = response.transcript_bn.trim();
  const translationEn = response.translation_en.trim();

  const items: VoiceParsedItemDraft[] = response.items.map((wire, index) => {
    const draft = wireItemToFormDraft(wire, speciesList, defaultUnitSystem);
    const uncertainFromMissing = mapMissingFields(response.missing_fields);
    if (wire.confidence < 0.75 && uncertainFromMissing.length === 0) {
      uncertainFromMissing.push('lengthMajor');
    }
    return evaluateVoiceItemDraft(
      {
        id: `voice-item-${index + 1}`,
        draft,
        confidence: wire.confidence,
        uncertainFields: uncertainFromMissing,
        reviewedByUser: false,
      },
      transcriptBn,
    );
  });

  const unintelligible =
    items.length === 0 || items.every((item) => item.confidence < 0.5);

  return {
    transcriptBn,
    translationEn,
    items,
    unintelligible,
    error: response.error,
  };
}
```

- [ ] **Step 4: Implement `mobile/src/features/voice/localBengaliParser.ts`**

Create `mobile/src/features/voice/localBengaliParser.ts`:

```typescript
import type { WoodSpecies } from '../../db';
import {
  type CalcType,
  CM_PER_INCH,
  METERS_PER_FOOT,
  roundDecimal,
  type UnitSystem,
} from '../../domain/math';
import { normalizeNumericInput } from '../calculator/calculatorForm';
import { matchWoodSpecies, type VoiceParseResponse, type VoiceWireItem } from './voiceContract';

const BENGALI_NUMBER_WORDS: Record<string, number> = {
  এক: 1, একটি: 1, একটা: 1, একট: 1,
  দুই: 2, দু: 2, দুটো: 2, দুটি: 2,
  তিন: 3, তিনটি: 3, তিনটে: 3,
  চার: 4, চারটি: 4, চারটে: 4,
  পাঁচ: 5, পাঁচটি: 5,
  ছয়: 6, ছয়: 6, ছয়টি: 6,
  সাত: 7, আট: 8, নয়: 9, নয়: 9,
  দশ: 10, এগারো: 11, বারো: 12, তেরো: 13, চৌদ্দ: 14, পনেরো: 15, ষোলো: 16, সতেরো: 17, আঠারো: 18, উনিশ: 19,
  বিশ: 20, কুড়ি: 20, পঁচিশ: 25, ত্রিশ: 30, পঁয়ত্রিশ: 35, চল্লিশ: 40, পয়তাল্লিশ: 45,
  পঞ্চাশ: 50, ষাট: 60, সত্তর: 70, আশি: 80, নব্বই: 90, একশ: 100,
  দেড়: 1.5, আড়াই: 2.5,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
};

function normalizeTextWithNumbers(input: string): string {
  let out = normalizeNumericInput(input).toLowerCase();

  // Handle "সাড়ে <word|number>" => N + 0.5
  out = out.replace(/সাড়ে\s+([^\s,;|]+)/g, (_m, tok: string) => {
    const num = BENGALI_NUMBER_WORDS[tok] ?? Number(tok);
    if (Number.isFinite(num)) {
      return String(num + 0.5);
    }
    return tok;
  });

  // Replace standalone number words (longest tokens first not needed if exact token boundary used)
  const tokens = out.split(/\s+/);
  const replaced = tokens.map((tok) => {
    const cleaned = tok.replace(/[.,;:|]/g, '');
    const mapped = BENGALI_NUMBER_WORDS[cleaned];
    return mapped !== undefined ? tok.replace(cleaned, String(mapped)) : tok;
  });

  return replaced.join(' ');
}

function detectCalcType(clause: string): { calcType: CalcType; explicit: boolean } {
  if (/গাছ|দাঁড়ানো|standing|tree/.test(clause)) {
    return { calcType: 'standing_tree', explicit: true };
  }
  if (/চিরাই|তক্তা|প্ল্যাঙ্ক|বোর্ড|স'ন|sawn|plank|beam|board/.test(clause)) {
    return { calcType: 'sawn_timber', explicit: true };
  }
  if (/গোল|রাউন্ড|round|log/.test(clause)) {
    return { calcType: 'round_log', explicit: true };
  }
  if (/চওড়া|width|পুরু|মোটা|thickness/.test(clause)) {
    return { calcType: 'sawn_timber', explicit: false };
  }
  return { calcType: 'round_log', explicit: false };
}

function detectSpecies(clause: string, speciesList: ReadonlyArray<WoodSpecies>): string {
  const words = clause.split(/\s+/);
  for (const w of words) {
    const matched = matchWoodSpecies(w, speciesList);
    if (matched) return matched.nameEn;
  }
  const fullMatch = matchWoodSpecies(clause, speciesList);
  return fullMatch ? fullMatch.nameEn : 'unknown';
}

function extractNumberAfterKeyword(
  clause: string,
  keywordsPattern: string,
): { value: number; unit: 'ft' | 'in' | 'm' | 'cm' | 'none' } | null {
  const regex = new RegExp(
    `(?:${keywordsPattern})\\s*(?:=|:)?\\s*(\\d+(?:\\.\\d+)?)\\s*(ফুট|ফিট|ft|feet|মিটার|মি|meter|m|ইঞ্চি|inch|in|সেমি|সেন্টিমিটার|cm)?`,
    'i',
  );
  const match = regex.exec(clause);
  if (!match || !match[1]) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;

  const rawUnit = (match[2] ?? '').toLowerCase();
  if (/^(ফুট|ফিট|ft|feet)$/.test(rawUnit)) return { value, unit: 'ft' };
  if (/^(মিটার|মি|meter|m)$/.test(rawUnit)) return { value, unit: 'm' };
  if (/^(সেমি|সেন্টিমিটার|cm)$/.test(rawUnit)) return { value, unit: 'cm' };
  if (/^(ইঞ্চি|inch|in)$/.test(rawUnit)) return { value, unit: 'in' };
  return { value, unit: 'none' };
}

function extractQuantity(clause: string): { quantity: number; found: boolean } {
  const match = /(\d+(?:\.\d+)?)\s*(?:পিস|টা|টি|গাছ|pieces?|pcs?)/i.exec(clause);
  if (match && match[1]) {
    const val = Math.round(Number(match[1]));
    if (Number.isInteger(val) && val > 0) {
      return { quantity: val, found: true };
    }
  }
  return { quantity: 1, found: false };
}

function toInches(val: number, unit: 'ft' | 'in' | 'm' | 'cm' | 'none', isMetricClause: boolean): number {
  if (unit === 'cm' || (unit === 'none' && isMetricClause)) return val / CM_PER_INCH;
  if (unit === 'm') return (val * 100) / CM_PER_INCH;
  if (unit === 'ft') return val * 12;
  return val;
}

function splitLengthImperial(lengthFtDecimal: number): { lengthFt: number; lengthIn: number } {
  const wholeFt = Math.floor(lengthFtDecimal);
  const remIn = roundDecimal((lengthFtDecimal - wholeFt) * 12, 2);
  if (remIn >= 11.99) {
    return { lengthFt: wholeFt + 1, lengthIn: 0 };
  }
  return { lengthFt: wholeFt, lengthIn: remIn };
}

function parseSingleClause(
  clause: string,
  speciesList: ReadonlyArray<WoodSpecies>,
  defaultUnitSystem: UnitSystem,
): { item: VoiceWireItem | null; missing: string[]; englishSummary: string } {
  const isMetric = /মিটার|সেন্টিমিটার|সেমি|\bcm\b|\bmeters?\b|\bm\b/i.test(clause);
  const unitSystem: UnitSystem = isMetric ? 'metric' : defaultUnitSystem;
  const { calcType } = detectCalcType(clause);
  const species = detectSpecies(clause, speciesList);

  const lengthMatch = extractNumberAfterKeyword(clause, 'লম্বা|দৈর্ঘ্য|উচ্চতা|length|height');
  const girthMatch = extractNumberAfterKeyword(clause, 'বেড়|ঘের|girth|circumference');
  const widthMatch = extractNumberAfterKeyword(clause, 'চওড়া|প্রস্থ|width');
  const thicknessMatch = extractNumberAfterKeyword(clause, 'পুরু|মোটা|thickness|thick');
  const { quantity } = extractQuantity(clause);

  const missing: string[] = [];
  let lengthFt: number | null = null;
  let lengthIn: number | null = 0;

  if (lengthMatch) {
    if (lengthMatch.unit === 'm' || (lengthMatch.unit === 'none' && isMetric)) {
      lengthFt = lengthMatch.value / METERS_PER_FOOT;
      lengthIn = 0;
    } else {
      const split = splitLengthImperial(lengthMatch.value);
      lengthFt = split.lengthFt;
      lengthIn = split.lengthIn;
    }
  } else {
    missing.push('length_ft');
  }

  let girthIn: number | null = null;
  let widthIn: number | null = null;
  let thicknessIn: number | null = null;

  if (calcType === 'sawn_timber') {
    if (widthMatch) {
      widthIn = toInches(widthMatch.value, widthMatch.unit, isMetric);
    } else {
      missing.push('width_in');
    }
    if (thicknessMatch) {
      thicknessIn = toInches(thicknessMatch.value, thicknessMatch.unit, isMetric);
    } else {
      missing.push('thickness_in');
    }
  } else {
    if (girthMatch) {
      girthIn = toInches(girthMatch.value, girthMatch.unit, isMetric);
    } else {
      missing.push('girth_in');
    }
  }

  const requiredPresent =
    lengthFt !== null &&
    (calcType === 'sawn_timber' ? widthIn !== null && thicknessIn !== null : girthIn !== null);

  if (!requiredPresent && missing.length >= 2) {
    return { item: null, missing, englishSummary: '' };
  }

  const confidence = requiredPresent ? 0.85 : 0.62;
  const label =
    calcType === 'round_log'
      ? 'Round log'
      : calcType === 'standing_tree'
        ? 'Standing tree'
        : 'Sawn timber';

  const summary =
    calcType === 'sawn_timber'
      ? `${label}, length ${lengthFt ?? '?'} ft, width ${widthIn ?? '?'} in, thickness ${thicknessIn ?? '?'} in, ${quantity} pcs`
      : `${label}, length ${lengthFt ?? '?'} ft, girth ${girthIn ?? '?'} in, ${quantity} pcs`;

  return {
    item: {
      calc_type: calcType,
      wood_species: species,
      unit_system: unitSystem,
      length_ft: lengthFt,
      length_in: lengthIn,
      girth_in: girthIn,
      width_in: widthIn,
      thickness_in: thicknessIn,
      taper_factor: calcType === 'standing_tree' ? 1.0 : null,
      quantity,
      confidence,
    },
    missing,
    englishSummary: summary,
  };
}

export function parseBengaliTranscript(
  transcript: string,
  speciesList: ReadonlyArray<WoodSpecies>,
  defaultUnitSystem: UnitSystem = 'imperial',
): VoiceParseResponse {
  const trimmed = transcript.trim();
  if (!trimmed) {
    return {
      transcript_bn: '',
      translation_en: '',
      items: [],
      missing_fields: [],
      error: null,
    };
  }

  const normalized = normalizeTextWithNumbers(trimmed);
  const clauses = normalized
    .split(/\s*(?:এবং|আর|,|;|\|)\s*/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);

  const items: VoiceWireItem[] = [];
  const allMissing = new Set<string>();
  const summaries: string[] = [];

  for (const clause of clauses) {
    const parsed = parseSingleClause(clause, speciesList, defaultUnitSystem);
    for (const m of parsed.missing) allMissing.add(m);
    if (parsed.item) {
      items.push(parsed.item);
      summaries.push(parsed.englishSummary);
    }
  }

  return {
    transcript_bn: trimmed,
    translation_en: summaries.length > 0 ? summaries.join('; ') : trimmed,
    items,
    missing_fields: Array.from(allMissing),
    error: null,
  };
}
```

- [ ] **Step 5: Run tests and verify they pass**

Run from `mobile/`:

```bash
npx jest src/features/voice/__tests__/voiceContract.test.ts src/features/voice/__tests__/localBengaliParser.test.ts && npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add mobile/src/features/voice/voiceContract.ts mobile/src/features/voice/localBengaliParser.ts mobile/src/features/voice/__tests__/voiceContract.test.ts mobile/src/features/voice/__tests__/localBengaliParser.test.ts
git commit -m "feat(voice): add voice extraction validator, species matcher, and offline Bengali parser"
```

---

### Task 5: Online Upload Client (`onlineVoiceParser.ts`), Offline Speech Adapter (`offlineSpeechParser.ts`) & `useVoiceCapture` Hook (TDD)

**Files:**
- Create: `mobile/src/features/voice/hmacAttest.ts`
- Create: `mobile/src/features/voice/onlineVoiceParser.ts`
- Create: `mobile/src/features/voice/offlineSpeechParser.ts`
- Create: `mobile/src/features/voice/useVoiceCapture.ts`
- Test: `mobile/src/features/voice/__tests__/onlineVoiceParser.test.ts`
- Test: `mobile/src/features/voice/__tests__/offlineSpeechParser.test.ts`

**Interfaces:**
- Consumes: `VoiceParseResponse`, `parseBengaliTranscript` (Task 4), `expo-audio`, `expo-file-system`, `expo-speech-recognition`, `@react-native-community/netinfo`
- Produces:
  - `buildHmacAttestHeader(secret: string, timestampSec?: number): string`
  - `parseAudioOnline(params): Promise<VoiceParseResponse>` & `VoiceApiError` (`'RATE_LIMITED' | 'TIMEOUT' | 'NETWORK' | 'BAD_RESPONSE' | 'UNCONFIGURED'`)
  - `checkOfflineBengaliSupport(): Promise<{ installed: boolean; locale: string }>` & `recognizeOfflineSpeechOnce(...)`
  - `useVoiceCapture({ unitSystem, speciesList }): UseVoiceCaptureResult`

- [ ] **Step 1: Write `mobile/src/features/voice/hmacAttest.ts` (pure-TS SHA-256 + RFC 2104 HMAC)**

Create `mobile/src/features/voice/hmacAttest.ts`:

```typescript
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function encodeUtf8(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return new Uint8Array(bytes);
}

function sha256Bytes(data: Uint8Array): Uint8Array {
  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000) >>> 0, false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const W = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = W[i - 15]!;
      const w2 = W[i - 2]!;
      const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
      W[i] = ((W[i - 16]! + s0 + W[i - 7]! + s1) >>> 0);
    }

    let [a, b, c, d, e, f, g, h] = H as unknown as number[];
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e!, 6) ^ rotr(e!, 11) ^ rotr(e!, 25);
      const ch = (e! & f!) ^ (~e! & g!);
      const temp1 = (h! + S1 + ch + K[i]! + W[i]!) >>> 0;
      const S0 = rotr(a!, 2) ^ rotr(a!, 13) ^ rotr(a!, 22);
      const maj = (a! & b!) ^ (a! & c!) ^ (b! & c!);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d! + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0]! + a!) >>> 0;
    H[1] = (H[1]! + b!) >>> 0;
    H[2] = (H[2]! + c!) >>> 0;
    H[3] = (H[3]! + d!) >>> 0;
    H[4] = (H[4]! + e!) >>> 0;
    H[5] = (H[5]! + f!) >>> 0;
    H[6] = (H[6]! + g!) >>> 0;
    H[7] = (H[7]! + h!) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i += 1) {
    outView.setUint32(i * 4, H[i]!, false);
  }
  return out;
}

export function hmacSha256Hex(secret: string, message: string): string {
  const blockSize = 64;
  let keyBytes = encodeUtf8(secret);
  if (keyBytes.length > blockSize) {
    keyBytes = sha256Bytes(keyBytes);
  }

  const paddedKey = new Uint8Array(blockSize);
  paddedKey.set(keyBytes);

  const oKeyPad = new Uint8Array(blockSize);
  const iKeyPad = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i += 1) {
    oKeyPad[i] = paddedKey[i]! ^ 0x5c;
    iKeyPad[i] = paddedKey[i]! ^ 0x36;
  }

  const msgBytes = encodeUtf8(message);
  const innerInput = new Uint8Array(blockSize + msgBytes.length);
  innerInput.set(iKeyPad);
  innerInput.set(msgBytes, blockSize);
  const innerHash = sha256Bytes(innerInput);

  const outerInput = new Uint8Array(blockSize + innerHash.length);
  outerInput.set(oKeyPad);
  outerInput.set(innerHash, blockSize);
  const digest = sha256Bytes(outerInput);

  return Array.from(digest)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function buildHmacAttestHeader(
  secret: string,
  timestampSec: number = Math.floor(Date.now() / 1000),
): string {
  const sig = hmacSha256Hex(secret, String(timestampSec));
  return `${timestampSec}.${sig}`;
}
```

- [ ] **Step 2: Write failing tests for `onlineVoiceParser.ts` and `offlineSpeechParser.ts`**

Create `mobile/src/features/voice/__tests__/onlineVoiceParser.test.ts`:

```typescript
import crypto from 'node:crypto';
import { buildHmacAttestHeader } from '../hmacAttest';
import { parseAudioOnline, VoiceApiError } from '../onlineVoiceParser';

describe('onlineVoiceParser & hmacAttest', () => {
  it('computes RFC 2104 HMAC-SHA256 matching Node crypto exactly', () => {
    const secret = 'test-shared-secret-value-12345';
    const ts = 1_700_000_123;
    const expectedSig = crypto.createHmac('sha256', secret).update(String(ts)).digest('hex');
    expect(buildHmacAttestHeader(secret, ts)).toBe(`${ts}.${expectedSig}`);
  });

  it('uploads audio multipart form, attaches X-App-Attest, and returns parsed JSON', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        transcript_bn: 'গোল কাঠ দশ ফুট',
        translation_en: 'Round log 10 ft',
        items: [],
        missing_fields: [],
        error: null,
      }),
    });

    const result = await parseAudioOnline({
      audioUri: 'file:///cache/voice-1.m4a',
      mimeType: 'audio/m4a',
      durationMs: 3200,
      baseUrl: 'https://voice.example.com/',
      attestSecret: 'test-shared-secret-value-12345',
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    expect(result.transcript_bn).toBe('গোল কাঠ দশ ফুট');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://voice.example.com/api/v1/voice-parse');
    expect((init.headers as Record<string, string>)['X-App-Attest']).toMatch(/^\d+\.[0-9a-f]{64}$/);
  });

  it('classifies 429 rate limit, 504/AbortError timeout, and missing baseUrl', async () => {
    await expect(
      parseAudioOnline({
        audioUri: 'file:///cache/a.m4a',
        baseUrl: '',
      }),
    ).rejects.toMatchObject({ code: 'UNCONFIGURED' });

    const rateLimitedFetch = jest.fn().mockResolvedValue({ ok: false, status: 429 });
    await expect(
      parseAudioOnline({
        audioUri: 'file:///cache/a.m4a',
        baseUrl: 'https://voice.example.com',
        fetchFn: rateLimitedFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', status: 429 });

    const abortFetch = jest.fn().mockRejectedValue(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    await expect(
      parseAudioOnline({
        audioUri: 'file:///cache/a.m4a',
        baseUrl: 'https://voice.example.com',
        fetchFn: abortFetch as unknown as typeof fetch,
      }),
    ).rejects.toBeInstanceOf(VoiceApiError);
  });
});
```

Create `mobile/src/features/voice/__tests__/offlineSpeechParser.test.ts`:

```typescript
jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    getSupportedLocales: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
    addListener: jest.fn(),
    androidTriggerOfflineModelDownload: jest.fn(),
  },
}));

import NetInfo from '@react-native-community/netinfo';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import {
  checkIsOnline,
  checkOfflineBengaliSupport,
  triggerBengaliOfflineDownload,
} from '../offlineSpeechParser';

describe('offlineSpeechParser & NetInfo connectivity check', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('detects offline network state quickly via NetInfo.fetch', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValueOnce({
      type: 'none',
      isConnected: false,
      isInternetReachable: false,
    });
    expect(await checkIsOnline()).toBe(false);

    (NetInfo.fetch as jest.Mock).mockResolvedValueOnce({
      type: 'wifi',
      isConnected: true,
      isInternetReachable: true,
    });
    expect(await checkIsOnline()).toBe(true);
  });

  it('checks installed on-device Bengali locales and triggers offline pack download', async () => {
    (ExpoSpeechRecognitionModule.getSupportedLocales as jest.Mock).mockResolvedValueOnce({
      locales: ['bn-IN', 'en-IN'],
      installedLocales: ['bn-IN'],
    });

    await expect(checkOfflineBengaliSupport()).resolves.toEqual({
      installed: true,
      locale: 'bn-IN',
    });

    (ExpoSpeechRecognitionModule.getSupportedLocales as jest.Mock).mockResolvedValueOnce({
      locales: ['bn-IN', 'en-IN'],
      installedLocales: ['en-IN'],
    });

    await expect(checkOfflineBengaliSupport()).resolves.toEqual({
      installed: false,
      locale: 'bn-IN',
    });

    await triggerBengaliOfflineDownload('bn-IN');
    expect(ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload).toHaveBeenCalledWith({
      locale: 'bn-IN',
    });
  });
});
```

- [ ] **Step 3: Run tests to verify failure**

Run from `mobile/`:

```bash
npx jest src/features/voice/__tests__/onlineVoiceParser.test.ts src/features/voice/__tests__/offlineSpeechParser.test.ts
```

Expected: FAIL (modules do not exist yet).

- [ ] **Step 4: Implement `onlineVoiceParser.ts`, `offlineSpeechParser.ts`, and `useVoiceCapture.ts`**

Create `mobile/src/features/voice/onlineVoiceParser.ts`:

```typescript
import { buildHmacAttestHeader } from './hmacAttest';
import type { VoiceParseResponse } from './voiceContract';

export type VoiceApiErrorCode =
  | 'UNCONFIGURED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'NETWORK'
  | 'BAD_RESPONSE';

export class VoiceApiError extends Error {
  constructor(
    public readonly code: VoiceApiErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'VoiceApiError';
  }
}

export interface OnlineVoiceParseOptions {
  audioUri: string;
  mimeType?: string;
  durationMs?: number;
  languageHint?: string;
  baseUrl?: string;
  attestSecret?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export async function parseAudioOnline(
  options: OnlineVoiceParseOptions,
): Promise<VoiceParseResponse> {
  const baseUrl = (options.baseUrl ?? process.env['EXPO_PUBLIC_VOICE_API_URL'] ?? '').trim();
  if (!baseUrl) {
    throw new VoiceApiError('UNCONFIGURED', 'Voice proxy URL is not configured');
  }

  const endpoint = `${baseUrl.replace(/\/+$/, '')}/api/v1/voice-parse`;
  const timeoutMs = options.timeoutMs ?? 8000;
  const fetchImpl = options.fetchFn ?? fetch;

  const formData = new FormData();
  formData.append('audio', {
    uri: options.audioUri,
    name: 'voice-note.m4a',
    type: options.mimeType ?? 'audio/m4a',
  } as unknown as Blob);
  formData.append('language_hint', options.languageHint ?? 'bn');
  if (options.durationMs !== undefined) {
    formData.append('duration_ms', String(Math.round(options.durationMs)));
  }

  const headers: Record<string, string> = {};
  const attestSecret = (options.attestSecret ?? process.env['EXPO_PUBLIC_APP_ATTEST_SECRET'] ?? '').trim();
  if (attestSecret) {
    headers['X-App-Attest'] = buildHmacAttestHeader(attestSecret);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers,
      body: formData,
      signal: controller.signal,
    });

    if (response.status === 429) {
      throw new VoiceApiError('RATE_LIMITED', 'Voice rate limit reached', 429);
    }
    if (response.status === 504) {
      throw new VoiceApiError('TIMEOUT', 'Voice proxy upstream timeout', 504);
    }
    if (!response.ok) {
      throw new VoiceApiError('BAD_RESPONSE', `Voice proxy error (${response.status})`, response.status);
    }

    return (await response.json()) as VoiceParseResponse;
  } catch (err) {
    if (err instanceof VoiceApiError) {
      throw err;
    }
    if (err instanceof Error && (err.name === 'AbortError' || err.message.toLowerCase().includes('abort'))) {
      throw new VoiceApiError('TIMEOUT', 'Voice request timed out after 8 seconds');
    }
    throw new VoiceApiError('NETWORK', 'Could not reach voice parser');
  } finally {
    clearTimeout(timer);
  }
}
```

Create `mobile/src/features/voice/offlineSpeechParser.ts`:

```typescript
import NetInfo from '@react-native-community/netinfo';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';

export async function checkIsOnline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return Boolean(state.isConnected) && state.isInternetReachable !== false;
  } catch {
    return false;
  }
}

export async function checkOfflineBengaliSupport(): Promise<{ installed: boolean; locale: string }> {
  try {
    const res = await ExpoSpeechRecognitionModule.getSupportedLocales({
      androidRecognitionServicePackage: 'com.google.android.as',
    });
    const installedSet = new Set(res.installedLocales);
    if (installedSet.has('bn-IN')) {
      return { installed: true, locale: 'bn-IN' };
    }
    if (installedSet.has('bn-BD')) {
      return { installed: true, locale: 'bn-BD' };
    }
    const supportedLocale = res.locales.includes('bn-BD') ? 'bn-BD' : 'bn-IN';
    return { installed: false, locale: supportedLocale };
  } catch {
    return { installed: false, locale: 'bn-IN' };
  }
}

export async function triggerBengaliOfflineDownload(locale = 'bn-IN'): Promise<boolean> {
  try {
    await ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale });
    return true;
  } catch {
    return false;
  }
}
```

Create `mobile/src/features/voice/useVoiceCapture.ts`:

```typescript
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import { deleteAsync } from 'expo-file-system/legacy';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { WoodSpecies } from '../../db';
import type { UnitSystem } from '../../domain/math';
import { parseBengaliTranscript } from './localBengaliParser';
import {
  checkIsOnline,
  checkOfflineBengaliSupport,
  triggerBengaliOfflineDownload,
} from './offlineSpeechParser';
import { parseAudioOnline, VoiceApiError } from './onlineVoiceParser';
import { normalizeVoiceResponse, type VoiceNormalizedSession } from './voiceContract';

export const MAX_RECORDING_SECONDS = 15;

const VOICE_RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  extension: '.m4a',
  android: {
    outputFormat: 'mpeg4',
    audioEncoder: 'aac',
    sampleRate: 16000,
    maxFileSize: 1 * 1024 * 1024,
  },
};

export type VoiceCaptureStatus =
  | 'idle'
  | 'recording_online'
  | 'recording_offline'
  | 'processing';

export type VoiceErrorKind =
  | 'permission_denied'
  | 'rate_limited'
  | 'timeout'
  | 'server_failed'
  | 'offline_pack_missing'
  | 'speech_failed';

export interface VoiceSessionState {
  status: VoiceCaptureStatus;
  source: 'online' | 'offline' | null;
  elapsedSeconds: number;
  interimTranscript: string;
  bannerNotice: 'offline' | 'unconfigured' | null;
  errorKind: VoiceErrorKind | null;
  session: VoiceNormalizedSession | null;
}

export function useVoiceCapture({
  unitSystem,
  speciesList,
}: {
  unitSystem: UnitSystem;
  speciesList: ReadonlyArray<WoodSpecies>;
}) {
  const recorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);

  const [status, setStatus] = useState<VoiceCaptureStatus>('idle');
  const [source, setSource] = useState<'online' | 'offline' | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [bannerNotice, setBannerNotice] = useState<'offline' | 'unconfigured' | null>(null);
  const [errorKind, setErrorKind] = useState<VoiceErrorKind | null>(null);
  const [session, setSession] = useState<VoiceNormalizedSession | null>(null);

  const lastAudioUriRef = useRef<string | null>(null);
  const lastDurationMsRef = useRef(0);
  const elapsedMsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const offlineTranscriptRef = useRef('');
  const offlineSubsRef = useRef<Array<{ remove: () => void }>>([]);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cleanupOfflineListeners = useCallback(() => {
    for (const sub of offlineSubsRef.current) {
      sub.remove();
    }
    offlineSubsRef.current = [];
  }, []);

  const deleteTempAudio = useCallback(async (uri: string | null) => {
    if (!uri) return;
    try {
      await deleteAsync(uri, { idempotent: true });
    } catch {
      // Ignore cleanup errors on already-removed cache files.
    }
  }, []);

  const uploadRecording = useCallback(
    async (uri: string, durationMs: number) => {
      setStatus('processing');
      setSource('online');
      setErrorKind(null);
      try {
        const wire = await parseAudioOnline({
          audioUri: uri,
          durationMs,
        });
        setSession(normalizeVoiceResponse(wire, speciesList, unitSystem));
        setStatus('idle');
        await deleteTempAudio(uri);
        lastAudioUriRef.current = null;
      } catch (err) {
        setStatus('idle');
        if (err instanceof VoiceApiError) {
          if (err.code === 'RATE_LIMITED') {
            setErrorKind('rate_limited');
          } else if (err.code === 'TIMEOUT') {
            setErrorKind('timeout');
          } else {
            setErrorKind('server_failed');
          }
        } else {
          setErrorKind('server_failed');
        }
      }
    },
    [deleteTempAudio, speciesList, unitSystem],
  );

  const stopOnlineRecording = useCallback(
    async (cancelOnly = false) => {
      clearTimers();
      try {
        await recorder.stop();
      } catch {
        // Ignore if already stopped.
      }
      const uri = recorder.uri ?? lastAudioUriRef.current;
      const durationMs = Math.max(500, elapsedMsRef.current);

      if (cancelOnly || !uri) {
        await deleteTempAudio(uri);
        lastAudioUriRef.current = null;
        setStatus('idle');
        return;
      }

      lastAudioUriRef.current = uri;
      lastDurationMsRef.current = durationMs;
      await uploadRecording(uri, durationMs);
    },
    [clearTimers, deleteTempAudio, recorder, uploadRecording],
  );

  const startOfflineRecognition = useCallback(
    async (reason: 'offline' | 'unconfigured' | null = 'offline') => {
      cleanupOfflineListeners();
      setErrorKind(null);
      setBannerNotice(reason);
      setInterimTranscript('');
      offlineTranscriptRef.current = '';

      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        setStatus('idle');
        setErrorKind('permission_denied');
        return;
      }

      const pack = await checkOfflineBengaliSupport();
      setStatus('recording_offline');
      setSource('offline');

      const resultSub = ExpoSpeechRecognitionModule.addListener('result', (event) => {
        const top = event.results[0]?.transcript ?? '';
        if (top) {
          offlineTranscriptRef.current = top;
          setInterimTranscript(top);
        }
      });

      const errorSub = ExpoSpeechRecognitionModule.addListener('error', () => {
        cleanupOfflineListeners();
        setStatus('idle');
        setErrorKind(pack.installed ? 'speech_failed' : 'offline_pack_missing');
      });

      const endSub = ExpoSpeechRecognitionModule.addListener('end', () => {
        cleanupOfflineListeners();
        const finalText = offlineTranscriptRef.current.trim();
        setStatus('idle');
        if (!finalText) {
          setErrorKind(pack.installed ? 'speech_failed' : 'offline_pack_missing');
          return;
        }
        const parsed = parseBengaliTranscript(finalText, speciesList, unitSystem);
        setSession(normalizeVoiceResponse(parsed, speciesList, unitSystem));
      });

      offlineSubsRef.current = [resultSub, errorSub, endSub];
      ExpoSpeechRecognitionModule.start({
        lang: pack.locale,
        interimResults: true,
        requiresOnDeviceRecognition: pack.installed,
        addsPunctuation: false,
      });
    },
    [cleanupOfflineListeners, speciesList, unitSystem],
  );

  const startVoiceCapture = useCallback(async () => {
    setErrorKind(null);
    setBannerNotice(null);

    const existingPerm = await AudioModule.getRecordingPermissionsAsync();
    if (!existingPerm.granted) {
      const requested = await AudioModule.requestRecordingPermissionsAsync();
      if (!requested.granted) {
        setErrorKind('permission_denied');
        return;
      }
    }

    const online = await checkIsOnline();
    const proxyConfigured = Boolean((process.env['EXPO_PUBLIC_VOICE_API_URL'] ?? '').trim());
    if (!online) {
      await startOfflineRecognition('offline');
      return;
    }
    if (!proxyConfigured) {
      await startOfflineRecognition('unconfigured');
      return;
    }

    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: false });
      await recorder.prepareToRecordAsync();
      recorder.record();

      elapsedMsRef.current = 0;
      setElapsedSeconds(0);
      setSource('online');
      setStatus('recording_online');

      clearTimers();
      timerRef.current = setInterval(() => {
        elapsedMsRef.current += 500;
        const sec = Math.min(MAX_RECORDING_SECONDS, Math.floor(elapsedMsRef.current / 1000));
        setElapsedSeconds(sec);
        if (elapsedMsRef.current >= MAX_RECORDING_SECONDS * 1000) {
          void stopOnlineRecording(false);
        }
      }, 500);
    } catch {
      setStatus('idle');
      setErrorKind('server_failed');
    }
  }, [clearTimers, recorder, startOfflineRecognition, stopOnlineRecording]);

  const stopVoiceCapture = useCallback(async () => {
    if (status === 'recording_online') {
      await stopOnlineRecording(false);
    } else if (status === 'recording_offline') {
      ExpoSpeechRecognitionModule.stop();
    }
  }, [status, stopOnlineRecording]);

  const cancelVoiceCapture = useCallback(async () => {
    if (status === 'recording_online') {
      await stopOnlineRecording(true);
    } else if (status === 'recording_offline') {
      cleanupOfflineListeners();
      ExpoSpeechRecognitionModule.abort();
      setStatus('idle');
    }
  }, [cleanupOfflineListeners, status, stopOnlineRecording]);

  const retryOnlineUpload = useCallback(async () => {
    const uri = lastAudioUriRef.current;
    if (!uri) {
      await startVoiceCapture();
      return;
    }
    await uploadRecording(uri, lastDurationMsRef.current || 3000);
  }, [startVoiceCapture, uploadRecording]);

  const switchToOfflineAfterError = useCallback(async () => {
    await deleteTempAudio(lastAudioUriRef.current);
    lastAudioUriRef.current = null;
    await startOfflineRecognition('offline');
  }, [deleteTempAudio, startOfflineRecognition]);

  const dismissSession = useCallback(() => {
    setSession(null);
  }, []);

  const dismissError = useCallback(() => {
    void deleteTempAudio(lastAudioUriRef.current);
    lastAudioUriRef.current = null;
    setErrorKind(null);
    setBannerNotice(null);
  }, [deleteTempAudio]);

  useEffect(() => {
    return () => {
      clearTimers();
      cleanupOfflineListeners();
      void deleteTempAudio(lastAudioUriRef.current);
    };
  }, [cleanupOfflineListeners, clearTimers, deleteTempAudio]);

  return {
    status,
    source,
    elapsedSeconds,
    interimTranscript,
    bannerNotice,
    errorKind,
    session,
    startVoiceCapture,
    stopVoiceCapture,
    cancelVoiceCapture,
    retryOnlineUpload,
    switchToOfflineAfterError,
    dismissSession,
    dismissError,
    triggerOfflineDownload: () => triggerBengaliOfflineDownload('bn-IN'),
  };
}
```

- [ ] **Step 5: Run tests and typecheck**

Run from `mobile/`:

```bash
npx jest src/features/voice/__tests__/onlineVoiceParser.test.ts src/features/voice/__tests__/offlineSpeechParser.test.ts && npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add mobile/src/features/voice/hmacAttest.ts mobile/src/features/voice/onlineVoiceParser.ts mobile/src/features/voice/offlineSpeechParser.ts mobile/src/features/voice/useVoiceCapture.ts mobile/src/features/voice/__tests__/onlineVoiceParser.test.ts mobile/src/features/voice/__tests__/offlineSpeechParser.test.ts
git commit -m "feat(voice): add online audio uploader, HMAC attestation, and offline NetInfo/speech hook"
```

---

### Task 6: `VoiceMicButton`, Inline Editable `VoiceConfirmationSheet` Modal & Component Tests (TDD)

**Files:**
- Create: `mobile/src/features/voice/VoiceMicButton.tsx`
- Create: `mobile/src/features/voice/VoiceConfirmationSheet.tsx`
- Test: `mobile/src/features/voice/__tests__/voiceComponents.test.tsx`

**Interfaces:**
- Consumes: `ThemeColors`, `WoodSpecies`, `CurrencyCode`, `AppLanguage`, `NumericField`, `SegmentedControl`, `SpeciesPicker`, `evaluateVoiceItemDraft`, `VoiceNormalizedSession`, `VoiceParsedItemDraft`
- Produces:
  - `VoiceMicButton`: renders Mic trigger or active recording countdown bar (`Stop & Parse`, `Cancel`, processing spinner)
  - `VoiceConfirmationSheet`: bottom-sheet modal returning confirmed `LotItemInput[]` via `onConfirmItems(items: LotItemInput[])`

- [ ] **Step 1: Write failing RNTL v14 tests in `mobile/src/features/voice/__tests__/voiceComponents.test.tsx`**

Create `mobile/src/features/voice/__tests__/voiceComponents.test.tsx`:

```tsx
import '../../../i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { LIGHT_COLORS } from '../../../theme';
import { normalizeVoiceResponse } from '../voiceContract';
import { VoiceConfirmationSheet } from '../VoiceConfirmationSheet';
import { VoiceMicButton } from '../VoiceMicButton';

const SPECIES = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1800, isFavorite: true },
];

describe('VoiceMicButton & VoiceConfirmationSheet', () => {
  it('renders mic button idle and recording timer bar when recording_online', async () => {
    const onStart = jest.fn();
    const onStop = jest.fn();
    const onCancel = jest.fn();

    const { rerender } = await render(
      <VoiceMicButton
        status="idle"
        elapsedSeconds={0}
        interimTranscript=""
        colors={LIGHT_COLORS}
        onStart={onStart}
        onStop={onStop}
        onCancel={onCancel}
      />,
    );

    await fireEvent.press(screen.getByTestId('voice-mic-btn'));
    expect(onStart).toHaveBeenCalledTimes(1);

    await rerender(
      <VoiceMicButton
        status="recording_online"
        elapsedSeconds={7}
        interimTranscript=""
        colors={LIGHT_COLORS}
        onStart={onStart}
        onStop={onStop}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByText(/0:07/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-stop-btn'));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('blocks Confirm while amber review lock is active and confirms voice LotItemInput after editing', async () => {
    const uncertainSession = normalizeVoiceResponse(
      {
        transcript_bn: 'গোল কাঠ দশ ফুট বেড় চল্লিশ ইঞ্চি',
        translation_en: 'Round wood 10 ft girth 40 in',
        items: [
          {
            calc_type: 'round_log',
            wood_species: 'Segun',
            unit_system: 'imperial',
            length_ft: 10,
            length_in: 0,
            girth_in: 40,
            width_in: null,
            thickness_in: null,
            taper_factor: 1.0,
            quantity: 2,
            confidence: 0.65,
          },
        ],
        missing_fields: ['girth_in'],
        error: null,
      },
      SPECIES,
      'imperial',
    );

    const onConfirmItems = jest.fn();
    await render(
      <VoiceConfirmationSheet
        visible
        session={uncertainSession}
        source="online"
        currencyCode="INR"
        language="en"
        speciesList={SPECIES}
        colors={LIGHT_COLORS}
        onConfirmItems={onConfirmItems}
        onRetry={jest.fn()}
        onEnterManually={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    const confirmBtn = screen.getByTestId('voice-confirm-btn');
    expect(confirmBtn.props.accessibilityState?.disabled).toBe(true);

    // Editing uncertain girth clears review lock once values are valid
    await fireEvent.changeText(screen.getByTestId('voice-item-0-girth'), '42');
    expect(screen.getByTestId('voice-confirm-btn').props.accessibilityState?.disabled).toBe(false);

    await fireEvent.press(screen.getByTestId('voice-confirm-btn'));
    expect(onConfirmItems).toHaveBeenCalledWith([
      expect.objectContaining({
        calcType: 'round_log',
        girthIn: 42,
        quantity: 2,
        inputSource: 'voice',
        rawTranscript: 'গোল কাঠ দশ ফুট বেড় চল্লিশ ইঞ্চি',
      }),
    ]);
  });

  it('keeps raw transcript visible and shows Try Again + Enter Manually when unintelligible', async () => {
    const badSession = normalizeVoiceResponse(
      {
        transcript_bn: 'শব্দ স্পষ্ট নয়',
        translation_en: 'unclear speech',
        items: [],
        missing_fields: [],
        error: null,
      },
      SPECIES,
      'imperial',
    );

    const onEnterManually = jest.fn();
    await render(
      <VoiceConfirmationSheet
        visible
        session={badSession}
        source="offline"
        currencyCode="INR"
        language="en"
        speciesList={SPECIES}
        colors={LIGHT_COLORS}
        onConfirmItems={jest.fn()}
        onRetry={jest.fn()}
        onEnterManually={onEnterManually}
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByText('শব্দ স্পষ্ট নয়')).toBeTruthy();
    expect(screen.queryByTestId('voice-confirm-btn')).toBeNull();
    await fireEvent.press(screen.getByTestId('voice-manual-fallback-btn'));
    expect(onEnterManually).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run from `mobile/`:

```bash
npx jest src/features/voice/__tests__/voiceComponents.test.tsx
```

Expected: FAIL (`VoiceMicButton` & `VoiceConfirmationSheet` do not exist).

- [ ] **Step 3: Implement `VoiceMicButton.tsx` and `VoiceConfirmationSheet.tsx`**

Create `mobile/src/features/voice/VoiceMicButton.tsx`:

```tsx
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { RADIUS, SPACING, type ThemeColors } from '../../theme';
import type { VoiceCaptureStatus } from './useVoiceCapture';

interface VoiceMicButtonProps {
  status: VoiceCaptureStatus;
  elapsedSeconds: number;
  interimTranscript: string;
  colors: ThemeColors;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.min(99, Math.floor(seconds)));
  return `0:${s < 10 ? `0${s}` : s}`;
}

export function VoiceMicButton({
  status,
  elapsedSeconds,
  interimTranscript,
  colors,
  onStart,
  onStop,
  onCancel,
}: VoiceMicButtonProps) {
  const { t } = useTranslation();

  if (status === 'idle') {
    return (
      <Pressable
        testID="voice-mic-btn"
        accessibilityRole="button"
        accessibilityLabel={t('voice.actions.micButton')}
        onPress={onStart}
        style={[
          styles.micCardBtn,
          { backgroundColor: colors.secondary, borderColor: colors.secondary },
        ]}
      >
        <Ionicons name="mic" size={18} color={colors.secondaryText} />
        <Text style={[styles.micBtnText, { color: colors.secondaryText }]}>
          {t('voice.actions.micButton')}
        </Text>
      </Pressable>
    );
  }

  if (status === 'processing') {
    return (
      <View
        style={[
          styles.activeBar,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={[styles.activeText, { color: colors.text }]}>
          {t('voice.status.processing')}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.activeBar,
        { backgroundColor: colors.warningSurface, borderColor: colors.warning },
      ]}
    >
      <View style={styles.activeInfo}>
        <View style={styles.statusRow}>
          <Ionicons name="radio-button-on" size={16} color={colors.danger} />
          <Text style={[styles.activeText, { color: colors.text }]}>
            {status === 'recording_online'
              ? t('voice.status.listening', { elapsed: formatTimer(elapsedSeconds) })
              : t('voice.status.listeningOffline')}
          </Text>
        </View>
        {interimTranscript ? (
          <Text style={[styles.interimText, { color: colors.textMuted }]} numberOfLines={2}>
            {interimTranscript}
          </Text>
        ) : null}
      </View>
      <View style={styles.barActions}>
        <Pressable
          testID="voice-cancel-btn"
          accessibilityRole="button"
          onPress={onCancel}
          style={[styles.barBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Text style={[styles.barBtnText, { color: colors.text }]}>{t('voice.actions.cancel')}</Text>
        </Pressable>
        <Pressable
          testID="voice-stop-btn"
          accessibilityRole="button"
          onPress={onStop}
          style={[styles.barBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
        >
          <Text style={[styles.barBtnText, { color: colors.primaryText }]}>
            {t('voice.actions.stopAndParse')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  micCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  micBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  activeBar: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  activeInfo: {
    gap: SPACING.xs,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  activeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  interimText: {
    fontSize: 13,
  },
  barActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.sm,
  },
  barBtn: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
```

Create `mobile/src/features/voice/VoiceConfirmationSheet.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NumericField } from '../../components/NumericField';
import { SegmentedControl } from '../../components/SegmentedControl';
import type { LotItemInput, WoodSpecies } from '../../db';
import {
  type CalcType,
  type CurrencyCode,
  formatCbm,
  formatCft,
  formatCurrency,
  type UnitSystem,
} from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';
import type { MeasurementFormDraft, MeasurementFormField } from '../calculator/calculatorForm';
import { SpeciesPicker } from '../calculator/SpeciesPicker';
import {
  evaluateVoiceItemDraft,
  type VoiceNormalizedSession,
  type VoiceParsedItemDraft,
} from './voiceContract';

interface VoiceConfirmationSheetProps {
  visible: boolean;
  session: VoiceNormalizedSession | null;
  source: 'online' | 'offline' | null;
  currencyCode: CurrencyCode;
  language: AppLanguage;
  speciesList: ReadonlyArray<WoodSpecies>;
  colors: ThemeColors;
  onConfirmItems: (items: LotItemInput[]) => void;
  onRetry: () => void;
  onEnterManually: () => void;
  onClose: () => void;
}

export function VoiceConfirmationSheet({
  visible,
  session,
  source,
  currencyCode,
  language,
  speciesList,
  colors,
  onConfirmItems,
  onRetry,
  onEnterManually,
  onClose,
}: VoiceConfirmationSheetProps) {
  const { t } = useTranslation();
  const [items, setItems] = useState<VoiceParsedItemDraft[]>([]);

  useEffect(() => {
    setItems(session?.items ?? []);
  }, [session]);

  if (!visible || !session) return null;

  const updateItemDraft = (
    index: number,
    updater: (prev: MeasurementFormDraft) => MeasurementFormDraft,
    editedField?: MeasurementFormField,
  ) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const nextDraft = updater(item.draft);
        const remainingUncertain = editedField
          ? item.uncertainFields.filter((f) => f !== editedField)
          : item.uncertainFields;
        const isStillUncertain = remainingUncertain.length > 0;
        return evaluateVoiceItemDraft(
          {
            id: item.id,
            draft: nextDraft,
            confidence: item.confidence,
            uncertainFields: remainingUncertain,
            reviewedByUser: !isStillUncertain,
          },
          session.transcriptBn,
        );
      }),
    );
  };

  const handleAcknowledgeItem = (index: number) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        return evaluateVoiceItemDraft(
          {
            id: item.id,
            draft: item.draft,
            confidence: item.confidence,
            uncertainFields: [],
            reviewedByUser: true,
          },
          session.transcriptBn,
        );
      }),
    );
  };

  const canConfirm =
    !session.unintelligible &&
    items.length > 0 &&
    items.every((item) => item.evaluation.valid && !item.needsReview);

  const handleConfirm = () => {
    if (!canConfirm) return;
    const lotItems = items
      .map((i) => (i.evaluation.valid ? i.evaluation.lotItemInput : null))
      .filter((x): x is LotItemInput => x !== null);
    onConfirmItems(lotItems);
  };

  const currencySymbol = formatCurrencySymbol(currencyCode);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={[styles.title, { color: colors.text }]}>{t('voice.sheet.title')}</Text>
              <View style={[styles.sourcePill, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[styles.sourceText, { color: colors.textMuted }]}>
                  {source === 'offline' ? t('voice.sheet.sourceOffline') : t('voice.sheet.sourceOnline')}
                </Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose}>
              <Text style={[styles.closeLink, { color: colors.textMuted }]}>{t('common.close')}</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <View style={[styles.transcriptCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.metaLabel, { color: colors.textMuted }]}>{t('voice.sheet.transcriptBn')}</Text>
              <Text style={[styles.transcriptText, { color: colors.text }]}>{session.transcriptBn || '—'}</Text>
              {session.translationEn ? (
                <>
                  <Text style={[styles.metaLabel, { color: colors.textMuted, marginTop: SPACING.xs }]}>
                    {t('voice.sheet.translationEn')}
                  </Text>
                  <Text style={[styles.translationText, { color: colors.textMuted }]}>
                    {session.translationEn}
                  </Text>
                </>
              ) : null}
            </View>

            {session.unintelligible ? (
              <View style={[styles.amberCard, { backgroundColor: colors.warningSurface, borderColor: colors.warning }]}>
                <Text style={[styles.amberText, { color: colors.text }]}>
                  {t('voice.errors.unintelligible')}
                </Text>
                <View style={styles.rowActions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={onRetry}
                    style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                      {t('voice.actions.tryAgain')}
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="voice-manual-fallback-btn"
                    accessibilityRole="button"
                    onPress={onEnterManually}
                    style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                      {t('voice.actions.enterManually')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              items.map((item, idx) => {
                const isImperial = item.draft.unitSystem === 'imperial';
                const hasFieldWarning = (field: MeasurementFormField) =>
                  item.needsReview && item.uncertainFields.includes(field);

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.itemCard,
                      {
                        backgroundColor: item.needsReview ? colors.warningSurface : colors.surface,
                        borderColor: item.needsReview ? colors.warning : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.itemHeader}>
                      <Text style={[styles.itemTitle, { color: colors.text }]}>
                        {t('voice.sheet.itemLabel', { index: idx + 1 })}
                      </Text>
                      <Text style={[styles.confTag, { color: item.needsReview ? colors.warning : colors.primary }]}>
                        {t('voice.sheet.confidenceTag', { percent: Math.round(item.confidence * 100) })}
                        {' · '}
                        {item.needsReview ? t('voice.sheet.needsReview') : t('voice.sheet.reviewed')}
                      </Text>
                    </View>

                    {item.needsReview ? (
                      <Text style={[styles.lockNote, { color: colors.warning }]}>
                        {t('voice.sheet.reviewLockNote')}
                      </Text>
                    ) : null}

                    <SegmentedControl<CalcType>
                      value={item.draft.calcType}
                      options={[
                        { value: 'round_log', label: t('calc.modes.roundLog') },
                        { value: 'sawn_timber', label: t('calc.modes.sawnTimber') },
                        { value: 'standing_tree', label: t('calc.modes.standingTree') },
                      ]}
                      onChange={(calcType) => updateItemDraft(idx, (d) => ({ ...d, calcType }))}
                      colors={colors}
                    />

                    <SegmentedControl<UnitSystem>
                      value={item.draft.unitSystem}
                      options={[
                        { value: 'imperial', label: t('units.imperial') },
                        { value: 'metric', label: t('units.metric') },
                      ]}
                      onChange={(unitSystem) => updateItemDraft(idx, (d) => ({ ...d, unitSystem }))}
                      colors={colors}
                    />

                    <View style={styles.fieldRow}>
                      <View style={styles.fieldHalf}>
                        <NumericField
                          testID={`voice-item-${idx}-length`}
                          label={t('calc.fields.length')}
                          unit={isImperial ? t('units.ft') : t('units.m')}
                          value={item.draft.lengthMajor}
                          onChangeText={(v) =>
                            updateItemDraft(idx, (d) => ({ ...d, lengthMajor: v }), 'lengthMajor')
                          }
                          error={hasFieldWarning('lengthMajor') ? t('voice.sheet.needsReview') : undefined}
                          colors={colors}
                        />
                      </View>
                      <View style={styles.fieldHalf}>
                        {item.draft.calcType === 'sawn_timber' ? (
                          <NumericField
                            testID={`voice-item-${idx}-width`}
                            label={t('calc.fields.width')}
                            unit={isImperial ? t('units.in') : t('units.cm')}
                            value={item.draft.widthInput}
                            onChangeText={(v) =>
                              updateItemDraft(idx, (d) => ({ ...d, widthInput: v }), 'widthInput')
                            }
                            error={hasFieldWarning('widthInput') ? t('voice.sheet.needsReview') : undefined}
                            colors={colors}
                          />
                        ) : (
                          <NumericField
                            testID={`voice-item-${idx}-girth`}
                            label={t('calc.fields.girth')}
                            unit={isImperial ? t('units.in') : t('units.cm')}
                            value={item.draft.girthMinor}
                            onChangeText={(v) =>
                              updateItemDraft(idx, (d) => ({ ...d, girthMinor: v }), 'girthMinor')
                            }
                            error={hasFieldWarning('girthMinor') ? t('voice.sheet.needsReview') : undefined}
                            colors={colors}
                          />
                        )}
                      </View>
                    </View>

                    <View style={styles.fieldRow}>
                      {item.draft.calcType === 'sawn_timber' ? (
                        <View style={styles.fieldHalf}>
                          <NumericField
                            testID={`voice-item-${idx}-thickness`}
                            label={t('calc.fields.thickness')}
                            unit={isImperial ? t('units.in') : t('units.cm')}
                            value={item.draft.thicknessInput}
                            onChangeText={(v) =>
                              updateItemDraft(idx, (d) => ({ ...d, thicknessInput: v }), 'thicknessInput')
                            }
                            error={
                              hasFieldWarning('thicknessInput') ? t('voice.sheet.needsReview') : undefined
                            }
                            colors={colors}
                          />
                        </View>
                      ) : null}
                      <View style={styles.fieldHalf}>
                        <NumericField
                          testID={`voice-item-${idx}-quantity`}
                          label={t('calc.fields.quantity')}
                          value={item.draft.quantity}
                          keyboardType="number-pad"
                          onChangeText={(v) =>
                            updateItemDraft(idx, (d) => ({ ...d, quantity: v }), 'quantity')
                          }
                          error={hasFieldWarning('quantity') ? t('voice.sheet.needsReview') : undefined}
                          colors={colors}
                        />
                      </View>
                      <View style={styles.fieldHalf}>
                        <NumericField
                          label={t('calc.fields.ratePerCft')}
                          unit={currencySymbol}
                          value={item.draft.ratePerCft}
                          onChangeText={(v) => updateItemDraft(idx, (d) => ({ ...d, ratePerCft: v }))}
                          colors={colors}
                        />
                      </View>
                    </View>

                    <SpeciesPicker
                      speciesList={speciesList}
                      selectedSpeciesId={item.draft.woodSpeciesId}
                      language={language}
                      colors={colors}
                      onSelect={(s) =>
                        updateItemDraft(idx, (d) => ({
                          ...d,
                          woodSpeciesId: s?.id ?? null,
                          ratePerCft:
                            s && s.defaultRatePerCft > 0 ? String(s.defaultRatePerCft) : d.ratePerCft,
                        }))
                      }
                    />

                    {item.evaluation.valid ? (
                      <View style={styles.calcSummaryRow}>
                        <Text style={[styles.calcSummaryText, { color: colors.primary }]}>
                          {formatCft(item.evaluation.result.totalCft)} {t('common.cft')} ·{' '}
                          {formatCbm(item.evaluation.result.totalCbm)} {t('common.cbm')}
                        </Text>
                        <Text style={[styles.calcSummaryText, { color: colors.text }]}>
                          {formatCurrency(item.evaluation.result.amount, currencyCode)}
                        </Text>
                      </View>
                    ) : null}

                    {item.needsReview && item.evaluation.valid ? (
                      <Pressable
                        testID={`voice-ack-btn-${idx}`}
                        accessibilityRole="button"
                        onPress={() => handleAcknowledgeItem(idx)}
                        style={[styles.ackBtn, { borderColor: colors.warning, backgroundColor: colors.surface }]}
                      >
                        <Text style={[styles.ackBtnText, { color: colors.warning }]}>
                          {t('voice.actions.confirmReviewed')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>

          {!session.unintelligible ? (
            <View style={[styles.footerActions, { borderTopColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                onPress={onRetry}
                style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                  {t('voice.actions.tryAgain')}
                </Text>
              </Pressable>
              <Pressable
                testID="voice-confirm-btn"
                accessibilityRole="button"
                accessibilityState={{ disabled: !canConfirm }}
                disabled={!canConfirm}
                onPress={handleConfirm}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: canConfirm ? colors.primary : colors.surfaceMuted,
                    opacity: canConfirm ? 1 : 0.65,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: canConfirm ? colors.primaryText : colors.textMuted },
                  ]}
                >
                  {t('voice.actions.confirmAdd')}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    borderTopWidth: 1,
    paddingTop: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  title: { fontSize: 17, fontWeight: '800' },
  sourcePill: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  sourceText: { fontSize: 11, fontWeight: '700' },
  closeLink: { fontSize: 14, fontWeight: '700' },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
    gap: SPACING.md,
  },
  transcriptCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 2,
  },
  metaLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  transcriptText: { fontSize: 15, fontWeight: '700' },
  translationText: { fontSize: 13 },
  amberCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  amberText: { fontSize: 14, fontWeight: '600' },
  itemCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitle: { fontSize: 15, fontWeight: '800' },
  confTag: { fontSize: 12, fontWeight: '700' },
  lockNote: { fontSize: 12, fontWeight: '600' },
  fieldRow: { flexDirection: 'row', gap: SPACING.sm },
  fieldHalf: { flex: 1 },
  calcSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: SPACING.xs,
  },
  calcSummaryText: { fontSize: 14, fontWeight: '800' },
  ackBtn: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
  },
  ackBtnText: { fontSize: 13, fontWeight: '700' },
  footerActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    padding: SPACING.lg,
    borderTopWidth: 1,
  },
  rowActions: { flexDirection: 'row', gap: SPACING.sm },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700' },
  primaryBtn: {
    flex: 2,
    minHeight: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '800' },
});
```

- [ ] **Step 4: Run component tests and typecheck**

Run from `mobile/`:

```bash
npx jest src/features/voice/__tests__/voiceComponents.test.tsx && npm run typecheck
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add mobile/src/features/voice/VoiceMicButton.tsx mobile/src/features/voice/VoiceConfirmationSheet.tsx mobile/src/features/voice/__tests__/voiceComponents.test.tsx
git commit -m "feat(voice): add VoiceMicButton and inline-editable VoiceConfirmationSheet modal"
```

---

### Task 7: Wire Voice Input & Confirmation Sheet into Calculator Screen (`app/(tabs)/index.tsx`) + End-to-End Verification

**Files:**
- Modify: `mobile/app/(tabs)/index.tsx`
- Test: `mobile/src/features/voice/__tests__/calculatorVoiceIntegration.test.tsx`

**Interfaces:**
- Consumes: `useVoiceCapture`, `VoiceMicButton`, `VoiceConfirmationSheet`, `Linking.openSettings`
- Produces: Complete end-to-end voice input workflow on Calculator screen with offline banner, permission denial Settings CTA, API timeout/error recovery actions, and multi-item `addItem(...)` confirmation into `LotCartContext`.

- [ ] **Step 1: Write failing integration test for Calculator screen voice flows**

Create `mobile/src/features/voice/__tests__/calculatorVoiceIntegration.test.tsx`:

```tsx
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require('react');
    React.useEffect(() => cb(), [cb]);
  },
}));

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: () => ({}),
}));

jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

jest.mock('expo-audio', () => ({
  AudioModule: {
    getRecordingPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }),
    requestRecordingPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }),
  },
  RecordingPresets: { HIGH_QUALITY: {} },
  setAudioModeAsync: jest.fn(),
  useAudioRecorder: () => ({
    prepareToRecordAsync: jest.fn(),
    record: jest.fn(),
    stop: jest.fn(),
    uri: null,
  }),
}));

jest.mock('expo-file-system/legacy', () => ({
  deleteAsync: jest.fn(),
}));

jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    getSupportedLocales: jest.fn().mockResolvedValue({ locales: [], installedLocales: [] }),
    requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    androidTriggerOfflineModelDownload: jest.fn(),
  },
}));

jest.mock('../../../db', () => ({
  listSpecies: jest.fn().mockResolvedValue([]),
}));

const mockAddItem = jest.fn();
jest.mock('../../../state/LotCartContext', () => ({
  useLotCart: () => ({ addItem: mockAddItem }),
}));

jest.mock('../../../state/SettingsContext', () => ({
  useSettings: () => ({
    language: 'en',
    unitSystem: 'imperial',
    currencyCode: 'INR',
    colors: require('../../../theme').LIGHT_COLORS,
    setLanguage: jest.fn(),
    setUnitSystem: jest.fn(),
  }),
}));

import '../../../i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import CalculatorScreen from '../../../../app/(tabs)/index';

describe('CalculatorScreen voice integration', () => {
  it('shows permission prompt and opens App Settings when mic permission is denied', async () => {
    const openSettingsSpy = jest.spyOn(Linking, 'openSettings').mockResolvedValue();

    await render(<CalculatorScreen />);
    await fireEvent.press(screen.getByTestId('voice-mic-btn'));

    expect(await screen.findByText(/Microphone permission needed/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('voice-open-settings-btn'));
    expect(openSettingsSpy).toHaveBeenCalledTimes(1);
    openSettingsSpy.mockRestore();
  });
});
```

- [ ] **Step 2: Run test to verify failure**

Run from `mobile/`:

```bash
npx jest src/features/voice/__tests__/calculatorVoiceIntegration.test.tsx
```

Expected: FAIL (mic button and banners not yet wired in `mobile/app/(tabs)/index.tsx`).

- [ ] **Step 3: Wire `useVoiceCapture`, `VoiceMicButton`, status/error cards, and `VoiceConfirmationSheet` in `mobile/app/(tabs)/index.tsx`**

Modify `mobile/app/(tabs)/index.tsx`:
- Import `Linking` from `react-native`, `useVoiceCapture`, `VoiceMicButton`, `VoiceConfirmationSheet` from `@/src/features/voice/...`.
- Instantiate `const voice = useVoiceCapture({ unitSystem, speciesList });`.
- Render `<VoiceMicButton ... />` right below `topBar`.
- Render compact banners when:
  - `voice.bannerNotice`: offline mode (`t('voice.status.offlineBanner')` / `t('voice.status.proxyNotConfigured')`).
  - `voice.errorKind === 'permission_denied'`: inline card with `t('voice.errors.permissionTitle')`, `t('voice.errors.permissionMessage')`, **Open App Settings** (`testID="voice-open-settings-btn"`, `void Linking.openSettings()`), and **Enter Manually** (`voice.dismissError`).
  - `voice.errorKind === 'offline_pack_missing'`: **Download Bengali Pack** (`void voice.triggerOfflineDownload()`) + **Enter Manually**.
  - `voice.errorKind` is `'rate_limited' | 'timeout' | 'server_failed' | 'speech_failed'`: appropriate error message + **Retry**, **Use Offline Speech** (when not `speech_failed`), and **Enter Manually**.
- Render `<VoiceConfirmationSheet ... />`:
  - `onConfirmItems={(items) => { let total = 0; for (const it of items) { total += addItem(it).volumeCft; } setLastAddedCft(formatCft(total)); voice.dismissSession(); }}`
  - `onRetry={() => { voice.dismissSession(); void voice.startVoiceCapture(); }}`
  - `onEnterManually={voice.dismissSession}`
  - `onClose={voice.dismissSession}`

- [ ] **Step 4: Run full verification across BOTH `server/` and `mobile/`**

Run from `server/`:

```bash
npm run typecheck && npm test
```

Run from `mobile/`:

```bash
npm run typecheck && npm test -- --no-cache && npm test && npx expo-doctor
```

Expected:
- `server/`: `tsc --noEmit` exits 0, all Jest + Supertest suites pass.
- `mobile/`: `tsc --noEmit` exits 0, all Jest + RNTL suites pass on cold cache and warm cache, and `expo-doctor` checks `app.json` + new native plugins cleanly (note any pre-existing SDK 58 patch version output separately).

- [ ] **Step 5: Commit**

```bash
git add mobile/app/\(tabs\)/index.tsx mobile/src/features/voice/__tests__/calculatorVoiceIntegration.test.tsx
git commit -m "feat(calculator): integrate Bengali voice input, offline fallback, and confirmation sheet"
```
