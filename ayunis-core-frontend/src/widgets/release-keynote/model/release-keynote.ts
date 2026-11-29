import type { LinkProps } from '@tanstack/react-router';

/** A file under `public/`. The card is always light, so is the media. */
export interface KeynoteMedia {
  kind: 'image' | 'video';
  src: string;
}

/**
 * The copy of a scene lives in the `release-keynotes` namespace under
 * `keynotes.<keynote key>.<scene id>`; each scene type reads its own fields.
 */
export type KeynoteScene =
  | { id: string; type: 'hero' }
  | { id: string; type: 'feature'; media: KeynoteMedia }
  | {
      id: string;
      type: 'split';
      media: KeynoteMedia;
      mediaSide?: 'start' | 'end';
    }
  | { id: string; type: 'statement' }
  | { id: string; type: 'finale'; to: NonNullable<LinkProps['to']> };

export interface ReleaseKeynote {
  /** Stable and kebab case: the backend stores it as seen per user. */
  key: string;
  /** Users created after this day never see the keynote. */
  publishedAt: string;
  /** Illustration along the bottom; the watercolour city when omitted. */
  artwork?: string;
  scenes: KeynoteScene[];
}
