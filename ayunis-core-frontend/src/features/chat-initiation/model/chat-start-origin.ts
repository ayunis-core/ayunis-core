import type { CreateThreadDto } from '@ayunis/api-client/schemas';

/** Why a chat exists, e.g. a notification it was started about. */
export type ChatStartOrigin = NonNullable<CreateThreadDto['origin']>;
