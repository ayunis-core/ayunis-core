import { registerAs } from '@nestjs/config';

export const ANONYMIZATION_PROVIDERS = ['presidio', 'ayunis'] as const;
export type AnonymizationProvider = (typeof ANONYMIZATION_PROVIDERS)[number];

function provider(): AnonymizationProvider {
  return process.env.ANONYMIZATION_PROVIDER === 'ayunis'
    ? 'ayunis'
    : 'presidio';
}

export const anonymizationConfig = registerAs('anonymization', () => ({
  provider: provider(),
}));
