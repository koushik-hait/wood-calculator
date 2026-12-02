import { buildHmacAttestHeader } from './hmacAttest';
import type { VoiceParseResponse } from './voiceContract';

export type VoiceApiErrorCode =
  | 'UNCONFIGURED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'NETWORK'
  | 'BAD_RESPONSE';

/** Structured error raised by the online voice parsing client. */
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

/** Uploads a recorded audio file to the voice proxy and returns the parsed extraction payload. */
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

    try {
      return (await response.json()) as VoiceParseResponse;
    } catch {
      throw new VoiceApiError('BAD_RESPONSE', 'Invalid JSON from voice proxy', response.status);
    }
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
