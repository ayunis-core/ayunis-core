import type { SeededInput } from 'src/domain/runs/application/models/execute-run.model';
import type { PreparedRun } from 'src/domain/runs/application/models/run-assembly.model';
import { integrationWarningItems } from 'src/domain/runs/domain/run-integration-warning';
import type { RunStreamItem } from 'src/domain/runs/domain/run-pii-masks-update.entity';

/**
 * The notices a run streams after its seeded input; returns whether one of
 * them was a fair-use notice.
 */
export function* runNotices(
  prepared: PreparedRun,
  seeded: SeededInput,
): Generator<RunStreamItem, boolean> {
  // One fair-use notice is enough; the admission's also names the free model.
  const fairUseNotice = prepared.fairUseNotice ?? seeded.fairUseNotice;
  if (fairUseNotice) yield fairUseNotice;
  yield* integrationWarningItems(prepared.integrationWarnings);
  yield* integrationWarningItems(seeded.integrationWarnings);
  return fairUseNotice !== undefined;
}
