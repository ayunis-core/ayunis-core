import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { QueryFailedError, type Repository } from 'typeorm';
import { DuplicateCreditRateNameError } from 'src/iam/credit-rates/application/credit-rates.errors';
import {
  CreditRateRepository,
  type CreditRateChanges,
} from 'src/iam/credit-rates/application/ports/credit-rate.repository';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { CreditRateMapper } from './mappers/credit-rate.mapper';
import { CreditRateRecord } from './schema/credit-rate.record';

const PG_UNIQUE_VIOLATION = '23505';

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

  async findAll(): Promise<CreditRate[]> {
    const records = await this.repository.find({ order: { name: 'ASC' } });
    return records.map((record) => this.mapper.toDomain(record));
  }

  async create(creditRate: CreditRate): Promise<CreditRate> {
    try {
      await this.repository.insert(this.mapper.toRecord(creditRate));
      return creditRate;
    } catch (error) {
      throw this.translateNameConflict(error, creditRate.name);
    }
  }

  async update(
    id: UUID,
    changes: CreditRateChanges,
  ): Promise<CreditRate | null> {
    const values = definedChanges(changes);
    try {
      const result = await this.repository
        .createQueryBuilder()
        .update()
        .set(values)
        .where('id = :id', { id })
        .returning('*')
        .execute();
      const row = (result.raw as CreditRateRow[]).at(0);
      return row
        ? this.mapper.toDomain(
            Object.assign(new CreditRateRecord(), row, {
              creditsPerEuro: Number(row.creditsPerEuro),
            }),
          )
        : null;
    } catch (error) {
      throw this.translateNameConflict(error, values.name);
    }
  }

  async delete(id: UUID): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return (result.affected ?? 0) > 0;
  }

  private translateNameConflict(error: unknown, name?: string): unknown {
    if (
      name !== undefined &&
      isUniqueViolationOf(error, this.nameUniqueConstraint)
    ) {
      return new DuplicateCreditRateNameError(name);
    }
    return error;
  }

  private get nameUniqueConstraint(): string | undefined {
    return this.repository.metadata.uniques.find((unique) =>
      unique.columns.some((column) => column.propertyName === 'name'),
    )?.name;
  }
}

function definedChanges(changes: CreditRateChanges): CreditRateChanges {
  return Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  );
}

function isUniqueViolationOf(
  error: unknown,
  constraint: string | undefined,
): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return (
    driverError.code === PG_UNIQUE_VIOLATION &&
    driverError.constraint === constraint
  );
}
