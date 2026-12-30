import type { UUID } from 'crypto';

/** The organization, one of its teams, or a user with the teams they are in. */
export type AssignmentAudience =
  | { type: 'org' }
  | { type: 'team'; teamId: UUID }
  | { type: 'user'; teamIds: readonly UUID[] };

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

  /**
   * Whether every user of the audience may use the environment: the
   * organization only when it is assigned as a whole, a team when it or the
   * organization is assigned, a user when the organization or one of their
   * teams is.
   */
  reaches(audience: AssignmentAudience): boolean {
    if (this.organization) return true;
    switch (audience.type) {
      case 'org':
        return false;
      case 'team':
        return this.teamIds.includes(audience.teamId);
      case 'user':
        return audience.teamIds.some((teamId) => this.teamIds.includes(teamId));
    }
  }
}
