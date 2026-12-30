import type { UUID } from 'crypto';

/** Who may use an environment: the whole organization and/or some teams. */
export class EnvironmentAssignments {
  readonly organization: boolean;
  readonly teamIds: readonly UUID[];

  constructor(params: { organization: boolean; teamIds: readonly UUID[] }) {
    this.organization = params.organization;
    this.teamIds = [...new Set(params.teamIds)];
  }

  static none(): EnvironmentAssignments {
    return new EnvironmentAssignments({ organization: false, teamIds: [] });
  }
}
