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

export type TransferableResourceOwnerRef = Exclude<
  ResourceOwnerRef,
  { type: 'workspace' }
>;

/** "Personal" and "org" mean the acting user and their organization. */
export function toResourceOwnerRef(
  owner: TransferableResourceOwner,
  actor: { userId: UUID; orgId: UUID },
): TransferableResourceOwnerRef {
  switch (owner.type) {
    case 'personal':
      return { type: 'personal', userId: actor.userId };
    case 'team':
      return { type: 'team', teamId: owner.teamId };
    case 'org':
      return { type: 'org', orgId: actor.orgId };
  }
}

export function isSameResourceOwner(
  left: ResourceOwnerRef,
  right: ResourceOwnerRef,
): boolean {
  switch (left.type) {
    case 'personal':
      return right.type === 'personal' && right.userId === left.userId;
    case 'workspace':
      return (
        right.type === 'workspace' && right.workspaceId === left.workspaceId
      );
    case 'team':
      return right.type === 'team' && right.teamId === left.teamId;
    case 'org':
      return right.type === 'org' && right.orgId === left.orgId;
  }
}
