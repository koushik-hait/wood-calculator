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
