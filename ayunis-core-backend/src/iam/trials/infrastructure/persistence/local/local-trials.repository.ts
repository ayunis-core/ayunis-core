import { Injectable } from '@nestjs/common';
import type { Repository } from 'typeorm';
import {
  TrialRepository,
  type TrialChanges,
} from 'src/iam/trials/application/ports/trial.repository.port';
import { Trial } from 'src/iam/trials/domain/trial.entity';
import { TrialRecord } from './schema/trial.record';
import type { UUID } from 'crypto';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';

@Injectable()
export class LocalTrialsRepository extends TrialRepository {
  constructor(
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get trialRecord(): Repository<TrialRecord> {
    return this.txHost.tx.getRepository(TrialRecord);
  }

  async create(trial: Trial): Promise<Trial> {
    const record = new TrialRecord();
    record.id = trial.id;
    record.createdAt = trial.createdAt;
    record.updatedAt = trial.updatedAt;
    record.orgId = trial.orgId;
    record.creditAllowance = trial.creditAllowance;
    record.countingSince = trial.countingSince;
    return toDomain(await this.trialRecord.save(record));
  }

  async findByOrgId(orgId: UUID): Promise<Trial | null> {
    const record = await this.trialRecord.findOne({ where: { orgId } });
    return record ? toDomain(record) : null;
  }

  async update(orgId: UUID, changes: TrialChanges): Promise<Trial | null> {
    const result = await this.trialRecord
      .createQueryBuilder()
      .update(TrialRecord)
      .set({
        ...(changes.creditAllowance !== undefined && {
          creditAllowance: changes.creditAllowance,
        }),
        ...(changes.countingSince && { countingSince: changes.countingSince }),
      })
      .where('"orgId" = :orgId', { orgId })
      .returning('*')
      .execute();
    const row = (result.raw as TrialRow[]).at(0);
    return row
      ? toDomain({ ...row, creditAllowance: Number(row.creditAllowance) })
      : null;
  }
}

// RETURNING yields raw values: the decimal arrives as a string.
type TrialRow = Omit<TrialRecord, 'creditAllowance' | 'org'> & {
  creditAllowance: string;
};

function toDomain(record: Omit<TrialRecord, 'org'>): Trial {
  return new Trial({
    id: record.id,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    orgId: record.orgId,
    creditAllowance: record.creditAllowance,
    countingSince: record.countingSince,
  });
}
