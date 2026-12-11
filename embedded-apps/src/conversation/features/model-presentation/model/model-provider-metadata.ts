import { HostedIn } from '@/conversation/features/model-presentation/model/hosting';
import {
  PermittedLanguageModelResponseDtoProvider,
  type PermittedLanguageModelResponseDtoProvider as ModelProvider,
} from '@/shared/api/schemas';

const PROVIDER_HOSTED_IN: Record<ModelProvider, HostedIn> = {
  [PermittedLanguageModelResponseDtoProvider.otc]: HostedIn.DE,
  [PermittedLanguageModelResponseDtoProvider.openai]: HostedIn.US,
  [PermittedLanguageModelResponseDtoProvider.anthropic]: HostedIn.US,
  [PermittedLanguageModelResponseDtoProvider.bedrock]: HostedIn.EU,
  [PermittedLanguageModelResponseDtoProvider.mistral]: HostedIn.EU,
  [PermittedLanguageModelResponseDtoProvider.ollama]: HostedIn.SELF_HOSTED,
  [PermittedLanguageModelResponseDtoProvider.synaforce]: HostedIn.AYUNIS,
  [PermittedLanguageModelResponseDtoProvider.ayunis]: HostedIn.AYUNIS,
  [PermittedLanguageModelResponseDtoProvider.azure]: HostedIn.EU,
  [PermittedLanguageModelResponseDtoProvider.gemini]: HostedIn.US,
  [PermittedLanguageModelResponseDtoProvider.stackit]: HostedIn.DE,
  [PermittedLanguageModelResponseDtoProvider.scaleway]: HostedIn.EU,
};

// Flag rendering uses inline SVGs (see ProviderFlag) rather than Unicode flag
// emoji: Windows (Edge/Chrome) ships no glyphs for regional-indicator emoji, so
// emoji flags render as letter pairs there. These codes select the SVG to draw.
export type ProviderFlagCode = 'DE' | 'EU' | 'US';

const HOSTING_FLAG: Record<HostedIn, ProviderFlagCode> = {
  [HostedIn.DE]: 'DE',
  [HostedIn.EU]: 'EU',
  [HostedIn.US]: 'US',
  [HostedIn.SELF_HOSTED]: 'DE',
  [HostedIn.AYUNIS]: 'DE',
};

const HOSTING_PRIORITY: Record<HostedIn, number> = {
  [HostedIn.DE]: 0,
  [HostedIn.AYUNIS]: 0,
  [HostedIn.SELF_HOSTED]: 0,
  [HostedIn.EU]: 1,
  [HostedIn.US]: 2,
};

export function getHostedInByProvider(
  provider: ModelProvider,
): HostedIn | undefined {
  // The API may send providers added after this build, so treat the
  // exhaustive map as sparse at runtime.
  return (PROVIDER_HOSTED_IN as Partial<Record<ModelProvider, HostedIn>>)[
    provider
  ];
}

export function getFlagCodeByProvider(
  provider: ModelProvider,
): ProviderFlagCode | null {
  const hostedIn = getHostedInByProvider(provider);
  return hostedIn ? HOSTING_FLAG[hostedIn] : null;
}

export function getHostingPriority(provider: ModelProvider): number {
  const hostedIn = getHostedInByProvider(provider);
  return hostedIn ? HOSTING_PRIORITY[hostedIn] : 3;
}
