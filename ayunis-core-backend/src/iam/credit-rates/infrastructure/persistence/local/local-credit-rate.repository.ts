import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { Repository, SelectQueryBuilder } from 'typeorm';
import {
  CreditRateDefaultConflictError,
  CreditRateNotFoundError,
  DuplicateCreditRateNameError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import type { CreditRateOverview } from 'src/iam/credit-rates/application/models/credit-rate-overview.model';
import {
  CreditRateRepository,
  type CreditRateChanges,
  type CreditRateDeletion,
} from 'src/iam/credit-rates/application/ports/credit-rate.repository.port';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { CreditRateMapper } from './mappers/credit-rate.mapper';
import { CreditRateRecord } from './schema/credit-rate.record';
import { OrgCreditRateRecord } from './schema/org-credit-rate.record';
import {
  isConstraintViolation,
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
} from './pg-constraint-violation';

// RETURNING yields the raw row, which bypasses the column transformer.
type CreditRateRow = Omit<CreditRateRecord, 'creditsPerEuro'> & {
  creditsPerEuro: string;
};

@Injectable()
export class LocalCreditRateRepository extends CreditRateRepository {
  constructor(
    private readonly mapper: CreditRateMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repository(): Repository<CreditRateRecord> {
    return this.txHost.tx.getRepository(CreditRateRecord);
  }

  async findAll(): Promise<CreditRateOverview[]> {
    return await this.findOverviews(
      this.overviewQuery().orderBy('creditRate.name', 'ASC'),
    );
  }

  async findById(id: UUID): Promise<CreditRateOverview | null> {
    const overviews = await this.findOverviews(
      this.overviewQuery().where('creditRate.id = :id', { id }),
    );
    return overviews.at(0) ?? null;
  }

  async create(creditRate: CreditRate): Promise<CreditRate> {
    try {
      await this.writeTakingDefault(creditRate.isDefault, creditRate.id, () =>
        this.repository.insert(this.mapper.toRecord(creditRate)),
      );
      return creditRate;
    } catch (error) {
      throw this.translateConflict(error, creditRate.name);
    }
  }

  async update(id: UUID, changes: CreditRateChanges): Promise<CreditRate> {
    const values = definedChanges(changes);
    try {
      return await this.writeTakingDefault(values.isDefault, id, async () => {
        const result = await this.repository
          .createQueryBuilder()
          .update()
          .set(values)
          .where('id = :id', { id })
          .returning('*')
          .execute();
        const row = (result.raw as CreditRateRow[]).at(0);
        // Thrown inside the transaction, so a cleared default is restored.
        if (!row) {
          throw new CreditRateNotFoundError(id);
        }
        return this.mapper.toDomain(
          Object.assign(new CreditRateRecord(), row, {
            creditsPerEuro: Number(row.creditsPerEuro),
          }),
        );
      });
    } catch (error) {
      throw this.translateConflict(error, values.name);
    }
  }

  async delete(id: UUID): Promise<CreditRateDeletion> {
    try {
      const result = await this.repository.delete({ id });
      return (result.affected ?? 0) > 0 ? 'deleted' : 'not-found';
    } catch (error) {
      if (
        isConstraintViolation(
          error,
          PG_FOREIGN_KEY_VIOLATION,
          this.orgAssignmentForeignKey,
        )
      ) {
        return 'assigned';
      }
      throw error;
    }
  }

  private overviewQuery(): SelectQueryBuilder<CreditRateRecord> {
    return this.repository
      .createQueryBuilder('creditRate')
      .addSelect(
        (orgs) =>
          orgs
            .select('COUNT(*)')
            .from(OrgCreditRateRecord, 'link')
            .where('link.creditRateId = creditRate.id'),
        'orgCount',
      );
  }

  private async findOverviews(
    query: SelectQueryBuilder<CreditRateRecord>,
  ): Promise<CreditRateOverview[]> {
    const { entities, raw } = await query.getRawAndEntities<{
      orgCount: string;
    }>();
    // No join, so raw rows and entities are one row per credit rate, in order.
    return entities.map((record, index) => ({
      creditRate: this.mapper.toDomain(record),
      orgCount: Number(raw[index].orgCount),
    }));
  }

  /**
   * The partial unique index refuses a second default at once, so the
   * previous default loses the mark before `write` gives it to `id`; the
   * transaction hides the moment without a default.
   */
  private async writeTakingDefault<T>(
    isDefault: boolean | undefined,
    id: UUID,
    write: () => Promise<T>,
  ): Promise<T> {
    if (!isDefault) {
      return await write();
    }
    return await this.txHost.withTransaction(async () => {
      await this.repository
        .createQueryBuilder()
        .update()
        .set({ isDefault: false })
        .where('"isDefault" AND id <> :id', { id })
        .execute();
      return await write();
    });
  }

  private translateConflict(error: unknown, name?: string): unknown {
    if (
      name !== undefined &&
      isConstraintViolation(
        error,
        PG_UNIQUE_VIOLATION,
        this.nameUniqueConstraint,
      )
    ) {
      return new DuplicateCreditRateNameError(name);
    }
    if (
      isConstraintViolation(error, PG_UNIQUE_VIOLATION, this.defaultUniqueIndex)
    ) {
      return new CreditRateDefaultConflictError();
    }
    return error;
  }

  private get nameUniqueConstraint(): string | undefined {
    return this.repository.metadata.uniques.find((unique) =>
      unique.columns.some((column) => column.propertyName === 'name'),
    )?.name;
  }

  private get defaultUniqueIndex(): string | undefined {
    return this.repository.metadata.indices.find(
      (index) =>
        index.isUnique &&
        index.columns.some((column) => column.propertyName === 'isDefault'),
    )?.name;
  }

  private get orgAssignmentForeignKey(): string | undefined {
    return this.txHost.tx
      .getRepository(OrgCreditRateRecord)
      .metadata.foreignKeys.find((foreignKey) =>
        foreignKey.columns.some(
          (column) => column.propertyName === 'creditRateId',
        ),
      )?.name;
  }
}

function definedChanges(changes: CreditRateChanges): CreditRateChanges {
  return Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  );
}
