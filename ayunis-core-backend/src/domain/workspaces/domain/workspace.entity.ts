import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { assertValidWorkspaceFields } from './workspace-fields';
import {
  DEFAULT_WORKSPACE_COLOR,
  DEFAULT_WORKSPACE_ICON,
} from './workspaces.constants';

export class Workspace {
  public readonly id: UUID;
  public readonly orgId: UUID;
  public readonly createdAt: Date;
  public name: string;
  public description: string | null;
  public instruction: string | null;
  public icon: string;
  public color: string;
  public updatedAt: Date;

  /** Rehydrates as is: a stored workspace must load even if a rule changed. */
  constructor(params: {
    id?: UUID;
    orgId: UUID;
    name: string;
    description?: string | null;
    instruction?: string | null;
    icon?: string;
    color?: string;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.orgId = params.orgId;
    this.name = params.name;
    this.description = params.description ?? null;
    this.instruction = params.instruction ?? null;
    this.icon = params.icon ?? DEFAULT_WORKSPACE_ICON;
    this.color = params.color ?? DEFAULT_WORKSPACE_COLOR;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  static create(params: {
    orgId: UUID;
    name: string;
    description?: string | null;
    icon?: string;
    color?: string;
  }): Workspace {
    assertValidWorkspaceFields(params);
    return new Workspace(params);
  }

  rename(name: string): void {
    assertValidWorkspaceFields({ name });
    this.name = name;
    this.touch();
  }

  describe(description: string | null): void {
    assertValidWorkspaceFields({ description });
    this.description = description;
    this.touch();
  }

  instruct(instruction: string | null): void {
    this.instruction = instruction?.trim() || null;
    this.touch();
  }

  restyle(params: { icon?: string; color?: string }): void {
    assertValidWorkspaceFields(params);
    this.icon = params.icon ?? this.icon;
    this.color = params.color ?? this.color;
    this.touch();
  }

  /**
   * The mapper writes `updatedAt` through to the record, so TypeORM's
   * @UpdateDateColumn never gets to fill it in — an edit would otherwise keep
   * its old timestamp and never move in the "last updated" sort.
   */
  private touch(): void {
    this.updatedAt = new Date();
  }
}
