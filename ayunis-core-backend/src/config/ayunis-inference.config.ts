import { registerAs } from '@nestjs/config';

export const ayunisInferenceConfig = registerAs('ayunisInference', () => ({
  baseURL: process.env.AYUNIS_INFERENCE_BASE_URL,
  authToken: process.env.AYUNIS_INFERENCE_AUTH_TOKEN,
}));
