import { Injectable, Logger } from '@nestjs/common';
import { Repository } from 'typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { UUID } from 'crypto';

import { AcademyExternalTrainingRepository } from 'src/domain/academy/application/ports/academy-external-training.repository.port';
import { AcademyExternalTraining } from 'src/domain/academy/domain/academy-external-training.entity';
import { AcademyExternalTrainingRecord } from './schema/academy-external-training.record';
import { AcademyMapper } from './mappers/academy.mapper';

const TABLE = 'academy_external_trainings';
// Postgres returns no row for a conflicting insert whose update this skips.
const DAY_DIFFERS = `"${TABLE}"."completedAt" IS DISTINCT FROM EXCLUDED."completedAt"`;

@Injectable()
export class LocalAcademyExternalTrainingRepository implements AcademyExternalTrainingRepository {
  private readonly logger = new Logger(
    LocalAcademyExternalTrainingRepository.name,
  );

  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
    private readonly mapper: AcademyMapper,
  ) {}

  private get repository(): Repository<AcademyExternalTrainingRecord> {
    return this.txHost.tx.getRepository(AcademyExternalTrainingRecord);
  }

  async upsertWhenDayDiffers(
    training: AcademyExternalTraining,
  ): Promise<boolean> {
    this.logger.log({ userId: training.userId }, 'upsertWhenDayDiffers');
    const result = await this.repository
      .createQueryBuilder()
      .insert()
      .into(AcademyExternalTrainingRecord)
      .values(this.mapper.externalTrainingToRecord(training))
      .orUpdate(['completedAt', 'recordedByUserId'], ['userId'], {
        overwriteCondition: { where: DAY_DIFFERS },
      })
      .returning(['userId'])
      .execute();
    const written: unknown = result.raw;
    return Array.isArray(written) && written.length > 0;
  }

  async deleteByUser(userId: UUID): Promise<void> {
    this.logger.log({ userId }, 'deleteByUser');
    await this.repository.delete({ userId });
  }
}
