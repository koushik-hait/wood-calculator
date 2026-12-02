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
