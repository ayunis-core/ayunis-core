import type { ImageContent } from '@ayunis/inference';

/** Images a client posted with a tool result, held only for the run it continues. */
export interface ToolResultImages {
  toolCallId: string;
  images: ImageContent[];
}
