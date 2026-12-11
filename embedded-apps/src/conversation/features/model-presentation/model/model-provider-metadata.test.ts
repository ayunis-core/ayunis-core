import { HostedIn } from '@/conversation/features/model-presentation/model/hosting';
import { describe, expect, it } from 'vitest';
import { PermittedLanguageModelResponseDtoProvider } from '@/shared/api/schemas';
import {
  getFlagCodeByProvider,
  getHostedInByProvider,
  getHostingPriority,
} from '@/conversation/features/model-presentation/index.ts';

describe('model provider metadata', () => {
  it('returns backend hosted-in values for providers', () => {
    expect(
      getHostedInByProvider(
        PermittedLanguageModelResponseDtoProvider.synaforce,
      ),
    ).toBe(HostedIn.AYUNIS);
    expect(
      getHostedInByProvider(PermittedLanguageModelResponseDtoProvider.ollama),
    ).toBe(HostedIn.SELF_HOSTED);
    expect(
      getHostedInByProvider(PermittedLanguageModelResponseDtoProvider.scaleway),
    ).toBe(HostedIn.EU);
  });

  it('maps hosted-in values to flag codes used in model selectors', () => {
    expect(
      getFlagCodeByProvider(PermittedLanguageModelResponseDtoProvider.stackit),
    ).toBe('DE');
    expect(
      getFlagCodeByProvider(PermittedLanguageModelResponseDtoProvider.bedrock),
    ).toBe('EU');
    expect(
      getFlagCodeByProvider(PermittedLanguageModelResponseDtoProvider.openai),
    ).toBe('US');
  });

  it('degrades gracefully for providers without hosting metadata', () => {
    const unknownProvider =
      'unknown-provider' as PermittedLanguageModelResponseDtoProvider;
    expect(getFlagCodeByProvider(unknownProvider)).toBeNull();
    expect(getHostingPriority(unknownProvider)).toBe(3);
  });

  it('sorts German and sovereign hosting before EU and US hosting', () => {
    expect(
      getHostingPriority(PermittedLanguageModelResponseDtoProvider.ayunis),
    ).toBe(0);
    expect(
      getHostingPriority(PermittedLanguageModelResponseDtoProvider.azure),
    ).toBe(1);
    expect(
      getHostingPriority(PermittedLanguageModelResponseDtoProvider.gemini),
    ).toBe(2);
  });
});
