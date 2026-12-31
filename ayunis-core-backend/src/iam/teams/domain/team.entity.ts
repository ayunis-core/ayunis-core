import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { normalizeTeamName } from './team-name';

export class Team {
  public id: UUID;
  public name: string;
  public orgId: UUID;
  public modelOverrideEnabled: boolean;
  public createdAt: Date;
  public updatedAt: Date;

  constructor(params: {
    id?: UUID;
    name: string;
    orgId: UUID;
    modelOverrideEnabled?: boolean;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.name = params.name;
    this.orgId = params.orgId;
    this.modelOverrideEnabled = params.modelOverrideEnabled ?? false;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  rename(name: string, now: Date): void {
    this.name = normalizeTeamName(name);
    this.updatedAt = now;
  }

  setModelOverride(enabled: boolean, now: Date): void {
    this.modelOverrideEnabled = enabled;
    this.updatedAt = now;
  }
}
