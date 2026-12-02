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
