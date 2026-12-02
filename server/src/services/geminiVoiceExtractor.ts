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
