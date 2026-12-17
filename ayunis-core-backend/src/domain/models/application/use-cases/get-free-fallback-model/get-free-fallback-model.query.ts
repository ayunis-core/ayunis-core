import type { UUID } from 'crypto';

export class GetFreeFallbackModelQuery {
  constructor(
    public readonly orgId: UUID,
    public readonly userId: UUID,
    /** Whether the run is anonymous; only then may an anonymous-only model be returned. */
    public readonly isAnonymous: boolean,
    /** Whether the model must accept image inputs, because the message has images. */
    public readonly needsVision = false,
  ) {}
}
