import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import {
  compareWithBaseline,
  findViolations,
  toBaseline,
} from './check-architecture';

const root = mkdtempSync(join(tmpdir(), 'check-architecture-'));
after(() => rmSync(root, { recursive: true, force: true }));

function write(path: string, content = 'export {};\n') {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

write(
  'src/domain/alpha/alpha.module.ts',
  `import { Module } from '@nestjs/common';
import { DoItUseCase } from './application/use-cases/do-it/do-it.use-case';
import { AlphaGuard } from 'src/domain/alpha/application/guards/alpha.guard';
import { AlphaService } from 'src/domain/alpha/application/services/alpha.service';
import { BetaModule } from 'src/domain/beta/beta.module';
import { AlphaInternalModule } from './alpha-internal.module';
import { AlphaRepositoryModule } from './infrastructure/persistence/alpha-repository.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RateLimitGuard } from 'src/common/guards/rate-limit.guard';
const MORE = [AlphaService];
@Module({
  exports: [
    DoItUseCase, AlphaGuard, BetaModule, AlphaInternalModule, TypeOrmModule.forFeature([]),
    RateLimitGuard, AlphaRepositoryModule, ...MORE, 'TOKEN',
  ],
})
export class AlphaModule {}
`,
);
write(
  'src/domain/alpha/alpha-internal.module.ts',
  `import { Module } from '@nestjs/common';
import { AlphaService } from 'src/domain/alpha/application/services/alpha.service';
@Module({})
export class AlphaInternalModule {
  static register() {
    const exports = [AlphaService];
    return { module: AlphaInternalModule, exports };
  }
  static forTesting() {
    const exports = [];
    return exports;
  }
}
`,
);
write('src/domain/alpha/SUMMARY.md', '# alpha\n');
write('src/domain/alpha/README.md', '# alpha\n');
write('src/domain/alpha/application/use-cases/do-it/do-it.use-case.ts');
write('src/domain/alpha/application/use-cases/do-it/do-it.command.ts');
write('src/domain/alpha/application/use-cases/do-it/do-it.helper.ts');
write('src/domain/alpha/application/use-cases/loose.use-case.ts');
write('src/domain/alpha/application/guards/alpha.guard.ts');
write('src/domain/alpha/application/services/alpha.service.ts');
write('src/domain/alpha/application/services/alpha.helpers.ts');
write('src/domain/alpha/application/helpers/format.ts');
write('src/domain/alpha/application/alpha.errors.ts');
write('src/domain/alpha/application/alpha.types.ts');
write('src/domain/alpha/application/alpha.service.spec.ts');
write('src/domain/alpha/infrastructure/clients/http.client.ts');
write('src/domain/alpha/infrastructure/persistence/alpha-repository.module.ts');
write('src/domain/alpha/infrastructure/persistence/schema/alpha.record.ts');
write('src/domain/alpha/infrastructure/persistence/schema/alpha.ts');
write('src/domain/alpha/presenters/http/alpha.controller.ts');
write('src/domain/alpha/presenters/http/dtos/alpha-response.ts');
write('src/domain/alpha/testing/alpha.fixtures.ts');
write('src/domain/beta/beta.module.ts');
write('src/domain/rag/gamma/domain/gamma.entity.ts');
write('src/domain/rag/gamma/oddity/thing.ts');
write('src/iam/delta/domain/delta.entity.ts');
write(
  'tsconfig.json',
  JSON.stringify({
    compilerOptions: {
      module: 'nodenext',
      strict: true,
      target: 'ES2023',
      types: [],
      paths: { 'src/*': ['./src/*'] },
    },
  }),
);
write(
  'src/iam/epsilon/domain/plan.entity.ts',
  `export abstract class Plan {
  endsAt: Date | null = null;
  readonly tags: string[] = [];
  end(now: Date) { this.endsAt = now; }
}
export class SeatPlan extends Plan {
  constructor(public seats: number, seed: number) { super(); this.seats += seed; }
  set label(value: string) { this.tags.push(value); }
}
export interface PlanDraft { seats: number }
`,
);
write(
  'src/iam/epsilon/application/use-cases/end-plan/end-plan.use-case.ts',
  `import { SeatPlan, type PlanDraft } from 'src/iam/epsilon/domain/plan.entity';
class Progress { done = 0; }
export async function endPlan(load: () => Promise<SeatPlan>, draft: PlanDraft) {
  const plan = await load();
  const progress = new Progress();
  plan.endsAt = new Date();
  plan.endsAt ??= null;
  plan.seats++;
  plan.end(new Date());
  plan.label = 'ended';
  draft.seats = plan.seats;
  progress.done = 1;
  return plan.endsAt === null;
}
`,
);
write(
  'src/iam/epsilon/application/use-cases/end-plan/end-plan.use-case.spec.ts',
  `import { SeatPlan } from 'src/iam/epsilon/domain/plan.entity';
new SeatPlan(1, 0).seats = 2;
`,
);
write(
  'src/iam/epsilon/infrastructure/persistence/mappers/plan.mapper.ts',
  `import { SeatPlan } from 'src/iam/epsilon/domain/plan.entity';
export const map = (plan: SeatPlan) => { plan.seats = 3; };
`,
);
write(
  'src/domain/beta/application/services/beta.service.ts',
  `import type { SeatPlan } from 'src/iam/epsilon/domain/plan.entity';
export const grow = (plan: SeatPlan) => { plan.seats += 1; };
`,
);

test('reports every rule violation and nothing that follows the rules', () => {
  assert.deepEqual(toBaseline(findViolations(root)), {
    'root-module-exports': [
      'src/domain/alpha/alpha-internal.module.ts exports AlphaService',
      "src/domain/alpha/alpha.module.ts exports 'TOKEN'",
      'src/domain/alpha/alpha.module.ts exports AlphaRepositoryModule',
      'src/domain/alpha/alpha.module.ts exports AlphaService',
    ],
    'folder-names': [
      'src/domain/alpha/README.md',
      'src/domain/alpha/application/alpha.types.ts',
      'src/domain/alpha/application/helpers',
      'src/domain/alpha/infrastructure/clients',
      'src/domain/rag/gamma/oddity',
    ],
    'file-suffixes': [
      'src/domain/alpha/application/services/alpha.helpers.ts',
      'src/domain/alpha/application/use-cases/do-it/do-it.helper.ts',
      'src/domain/alpha/application/use-cases/loose.use-case.ts',
      'src/domain/alpha/infrastructure/persistence/schema/alpha.ts',
      'src/domain/alpha/presenters/http/dtos/alpha-response.ts',
    ],
    'entity-state': [
      'src/domain/beta/application/services/beta.service.ts sets SeatPlan.seats',
      'src/iam/epsilon/application/use-cases/end-plan/end-plan.use-case.ts sets Plan.endsAt',
      'src/iam/epsilon/application/use-cases/end-plan/end-plan.use-case.ts sets SeatPlan.seats',
    ],
  });
});

test('fails only on violations missing from the baseline, never on stale entries', () => {
  const violations = findViolations(root);
  const baseline = toBaseline(violations.slice(1));
  baseline['folder-names'].push('src/domain/alpha/application/long-gone');

  const { unknown, stale } = compareWithBaseline(violations, baseline);

  assert.deepEqual(unknown, [violations[0]]);
  assert.equal(stale, 1);
});
