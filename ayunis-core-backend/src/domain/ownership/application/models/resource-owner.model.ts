import type { UUID } from 'crypto';

/** Who owns a resource such as a skill or a knowledge base. */
export type ResourceOwner =
  | { type: 'personal' }
  | { type: 'workspace'; workspaceId: UUID }
  | { type: 'team'; teamId: UUID }
  | { type: 'org' };

/** The owners a resource can be moved between; workspace resources stay put. */
export type TransferableResourceOwner = Exclude<
  ResourceOwner,
  { type: 'workspace' }
>;

/** The owner of an existing resource, identified without the acting user. */
export type ResourceOwnerRef =
  | { type: 'personal'; userId: UUID }
  | { type: 'workspace'; workspaceId: UUID }
  | { type: 'team'; teamId: UUID }
  | { type: 'org'; orgId: UUID };
