export { default as Markdown } from '@/shared/ui/markdown/Markdown';
export { default as CodeBlock } from '@/shared/ui/markdown/Codeblock';
export { default as PiiText } from '@/shared/ui/markdown/PiiText';
export { default as SpeakerName } from '@/shared/ui/markdown/SpeakerName';
export {
  PiiMaskProvider,
  usePiiMasks,
} from '@/shared/ui/markdown/pii-mask-context';
export { SpeakerProvider } from '@/shared/ui/markdown/speaker-context';
export type {
  SpeakerEditRequestHandler,
  SpeakerEntry,
} from '@/shared/ui/markdown/speaker-context';
export type {
  PiiMaskEntry,
  PiiUnmaskRequestHandler,
} from '@/shared/ui/markdown/pii-mask-context';
export {
  SourceCitationProvider,
  useSourceCitationClick,
} from '@/shared/ui/markdown/source-citation-context';
export type { SourceCitation } from '@/shared/lib/markdown/source-citation.ts';
export type { SourceCitationClickHandler } from '@/shared/ui/markdown/source-citation-context';
export { resolvePiiTokens } from '@/shared/lib/markdown/pii-token.ts';
export {
  resolveSpeakerTokens,
  SUGGESTED_SPEAKER_MARKER_ATTRIBUTE,
} from '@/shared/lib/markdown/speaker-token.ts';
export { SPEECH_TEXT_ATTRIBUTE } from '@/shared/lib/markdown/speech-text.ts';
export type { MarkdownProps } from '@/shared/ui/markdown/Markdown';
export type { CodeBlockProps } from '@/shared/ui/markdown/Codeblock';
