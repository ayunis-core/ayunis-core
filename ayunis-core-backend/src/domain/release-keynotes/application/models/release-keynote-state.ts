export interface ReleaseKeynoteState {
  /** When the user was created: keynotes published before are not theirs. */
  readonly joinedAt: Date;
  readonly seenKeys: string[];
}
