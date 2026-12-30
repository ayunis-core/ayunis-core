import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { FindAllOrgIdsUseCase } from 'src/iam/orgs/application/use-cases/find-all-org-ids/find-all-org-ids.use-case';
import { ObjectStoragePort } from 'src/domain/storage/application/ports/object-storage.port';
import { PurgeOrgStorageUseCase } from 'src/domain/storage/application/use-cases/purge-org-storage/purge-org-storage.use-case';
import { PurgeOrgStorageCommand } from 'src/domain/storage/application/use-cases/purge-org-storage/purge-org-storage.command';
import { selectPurgeableOrgs } from 'src/domain/storage/domain/orphan-org-storage';

export interface SweepOrphanStorageResult {
  storageOrgCount: number;
  orphanOrgCount: number;
  purgedOrgCount: number;
  skippedRecentOrgCount: number;
  deletedObjectCount: number;
  failedObjectCount: number;
}

/**
 * Periodic sweep that purges object-storage (MinIO) blobs left behind by orgs
 * that no longer exist.
 *
 * Org deletion purges blobs only *after* the row delete succeeds (leak-not-loss,
 * AYC-470). If that deferred purge fails or the process dies in the window, the
 * blobs belong to a nonexistent org and nothing else ever reaches them — an
 * unbounded leak. This sweep closes that gap: it resolves the org ids embedded
 * in storage prefixes against the live org set and purges those with no row,
 * skipping any org whose blobs were touched inside the safety window.
 */
@Injectable()
export class SweepOrphanStorageUseCase {
  private readonly logger = new Logger(SweepOrphanStorageUseCase.name);

  constructor(
    private readonly objectStorage: ObjectStoragePort,
    private readonly findAllOrgIdsUseCase: FindAllOrgIdsUseCase,
    private readonly purgeOrgStorageUseCase: PurgeOrgStorageUseCase,
  ) {}

  async execute(): Promise<SweepOrphanStorageResult> {
    this.logger.log('Starting orphan storage sweep');

    const existingOrgIds = new Set<string>(
      await this.findAllOrgIdsUseCase.execute(),
    );
    const objects = await this.objectStorage.listObjectsWithMetadata();
    const { storageOrgIds, orphanOrgIds, purgeableOrgIds } =
      selectPurgeableOrgs(objects, existingOrgIds, new Date());

    const result: SweepOrphanStorageResult = {
      storageOrgCount: storageOrgIds.length,
      orphanOrgCount: orphanOrgIds.length,
      purgedOrgCount: 0,
      skippedRecentOrgCount: orphanOrgIds.length - purgeableOrgIds.length,
      deletedObjectCount: 0,
      failedObjectCount: 0,
    };
    for (const orgId of purgeableOrgIds) {
      await this.purgeOrphan(orgId as UUID, result);
    }

    this.logger.log({ ...result }, 'Finished orphan storage sweep');
    return result;
  }

  private async purgeOrphan(
    orgId: UUID,
    result: SweepOrphanStorageResult,
  ): Promise<void> {
    this.logger.warn({ orgId }, 'Purging storage of nonexistent org');
    const purge = await this.purgeOrgStorageUseCase.execute(
      new PurgeOrgStorageCommand(orgId),
    );
    result.purgedOrgCount++;
    result.deletedObjectCount += purge.deletedCount;
    result.failedObjectCount += purge.failedCount;
  }
}
