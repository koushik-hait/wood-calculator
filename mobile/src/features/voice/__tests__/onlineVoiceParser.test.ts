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

  it('computes RFC 2104 HMAC-SHA256 for keys longer than 64 bytes and UTF-8 secrets', () => {
    const longSecret = 'অতি-দীর্ঘ-গোপন-চাবি-'.repeat(8);
    const ts = 1_700_000_999;
    const expectedSig = crypto.createHmac('sha256', longSecret).update(String(ts)).digest('hex');
    expect(buildHmacAttestHeader(longSecret, ts)).toBe(`${ts}.${expectedSig}`);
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

  it('classifies 429 rate limit, 504/AbortError timeout, bad responses, network failures, and missing baseUrl', async () => {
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

    const gatewayTimeoutFetch = jest.fn().mockResolvedValue({ ok: false, status: 504 });
    await expect(
      parseAudioOnline({
        audioUri: 'file:///cache/a.m4a',
        baseUrl: 'https://voice.example.com',
        fetchFn: gatewayTimeoutFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'TIMEOUT', status: 504 });

    const badStatusFetch = jest.fn().mockResolvedValue({ ok: false, status: 502 });
    await expect(
      parseAudioOnline({
        audioUri: 'file:///cache/a.m4a',
        baseUrl: 'https://voice.example.com',
        fetchFn: badStatusFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'BAD_RESPONSE', status: 502 });

    const abortFetch = jest.fn().mockRejectedValue(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    await expect(
      parseAudioOnline({
        audioUri: 'file:///cache/a.m4a',
        baseUrl: 'https://voice.example.com',
        fetchFn: abortFetch as unknown as typeof fetch,
      }),
    ).rejects.toThrow(VoiceApiError);

    const networkFetch = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    await expect(
      parseAudioOnline({
        audioUri: 'file:///cache/a.m4a',
        baseUrl: 'https://voice.example.com',
        fetchFn: networkFetch as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('forwards external AbortSignal cancellation to fetch', async () => {
    const externalController = new AbortController();
    const fetchSpy = jest.fn((_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
        });
      });
    });

    const pending = parseAudioOnline({
      audioUri: 'file:///cache/a.m4a',
      baseUrl: 'https://voice.example.com',
      signal: externalController.signal,
      fetchFn: fetchSpy as unknown as typeof fetch,
    });

    externalController.abort();
    await expect(pending).rejects.toThrow(VoiceApiError);
  });
});
