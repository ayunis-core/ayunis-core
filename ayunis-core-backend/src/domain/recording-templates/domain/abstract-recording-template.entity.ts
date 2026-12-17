import { randomUUID, type UUID } from 'crypto';

export interface AbstractRecordingTemplateParams {
  id?: UUID;
  orgId: UUID;
  name: string;
  /** What the minutes contain and how they are written. */
  instructions: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export abstract class AbstractRecordingTemplate {
  readonly id: UUID;
  readonly orgId: UUID;
  name: string;
  instructions: string;
  readonly createdAt: Date;
  updatedAt: Date;

  protected constructor(params: AbstractRecordingTemplateParams) {
    this.id = params.id ?? randomUUID();
    this.orgId = params.orgId;
    this.name = params.name;
    this.instructions = params.instructions;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  update(name: string, instructions: string): void {
    this.name = name;
    this.instructions = instructions;
    this.updatedAt = new Date();
  }
}
