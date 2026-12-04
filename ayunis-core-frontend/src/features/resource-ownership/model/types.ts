export type OwnedResourceKind = 'skill' | 'knowledge-base' | 'recording';

/** An owner a skill, knowledge base or recording can be created for or moved to. */
export type OwnerSelection =
  | { ownerType: 'personal' }
  | { ownerType: 'team'; teamId: string }
  | { ownerType: 'org' };

/** The ownership fields every skill, knowledge-base and recording response carries. */
export interface OwnedResource {
  ownerType: 'personal' | 'workspace' | 'team' | 'org';
  teamId?: string;
}

/** Skills and knowledge bases can be created for a workspace, never moved there. */
export type CreationOwnerSelection =
  OwnerSelection | { ownerType: 'workspace'; workspaceId: string };

export interface OwnerOption<
  TSelection extends CreationOwnerSelection = OwnerSelection,
> {
  /** Stable select value: `personal`, `org`, `team:<id>` or `workspace:<id>`. */
  key: string;
  selection: TSelection;
  label: string;
}
