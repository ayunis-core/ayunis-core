export { useResourceOwnership } from './api/useResourceOwnership';
export { OwnerSelect } from './ui/OwnerSelect';
export { OwnerBadge } from './ui/OwnerBadge';
export { OwnerSections } from './ui/OwnerSections';
export { ownerChangeErrorKey } from './lib/owner-change-error';
export {
  canLinkKnowledgeBase,
  canManageResource,
  manageableOwners,
  ownerKey,
  ownerOf,
} from './lib/ownership';
export type { OwnerSectionOwner } from './lib/owner-sections';
export type {
  CreationOwnerSelection,
  OwnedResource,
  OwnedResourceKind,
  OwnerOption,
  OwnerSelection,
} from './model/types';
