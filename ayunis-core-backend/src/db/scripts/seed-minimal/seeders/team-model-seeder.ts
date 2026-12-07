import { randomUUID } from 'crypto';
import { TeamRecord } from 'src/iam/teams/infrastructure/repositories/local/schema/team.record';
import { PermittedModelRecord } from 'src/domain/models/infrastructure/persistence/local-permitted-models/schema/permitted-model.record';
import { PermittedModelScope } from 'src/domain/models/domain/value-objects/permitted-model-scope.enum';
import { OrgSeeder } from './base-seeder';
import type { SeedState } from 'src/db/scripts/seed-minimal/seed-state';
import type { OrgFixture } from 'src/db/scripts/seed-minimal/seed-types';

// Runs after UsageSeeder, which creates the teams.
export class TeamModelSeeder extends OrgSeeder {
  async seedForOrg(ctx: SeedState, org: OrgFixture): Promise<void> {
    const orgId = ctx.getOrg(org.key).id;
    const models = ctx.getModels();

    for (const [teamName, modelKeys] of Object.entries(
      org.teamModelGrants ?? {},
    )) {
      const team = await this.repo(TeamRecord).findOne({
        where: { orgId, name: teamName },
      });
      if (!team) {
        throw new Error(
          `Team "${teamName}" has model grants but is not in the teams of org "${org.key}"`,
        );
      }

      for (const modelKey of modelKeys) {
        const modelId = models[modelKey].id;
        await this.findOrCreate(
          this.repo(PermittedModelRecord),
          { scope: PermittedModelScope.TEAM, scopeId: team.id, modelId },
          () => ({
            id: randomUUID(),
            orgId,
            modelId,
            scope: PermittedModelScope.TEAM,
            scopeId: team.id,
            anonymousOnly: false,
          }),
          { entity: 'Team permitted model', name: `${teamName}: ${modelKey}` },
        );
      }
    }
  }
}
