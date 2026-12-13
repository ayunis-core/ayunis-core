import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import type {
  EntityManager,
  EntityTarget,
  ObjectLiteral,
  Repository,
} from 'typeorm';
import {
  CreditRateNotFoundError,
  CreditRateOrgNotFoundError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import { Paginated } from 'src/common/pagination';
import type { PaginatedQueryParams } from 'src/common/pagination/paginated.query';
import type { CreditRateOrg } from 'src/iam/credit-rates/application/models/credit-rate-org.model';
import type { OrgCreditRate } from 'src/iam/credit-rates/application/models/org-credit-rate.model';
import { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { CreditRateMapper } from './mappers/credit-rate.mapper';
import { CreditRateRecord } from './schema/credit-rate.record';
import { OrgCreditRateRecord } from './schema/org-credit-rate.record';
import {
  isConstraintViolation,
  PG_FOREIGN_KEY_VIOLATION,
} from './pg-constraint-violation';

@Injectable()
export class LocalOrgCreditRateRepository extends OrgCreditRateRepository {
  constructor(
    private readonly mapper: CreditRateMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repository(): Repository<OrgCreditRateRecord> {
    return this.txHost.tx.getRepository(OrgCreditRateRecord);
  }

  async findByOrgId(orgId: UUID): Promise<OrgCreditRate | null> {
    const link = await this.repository.findOne({
      where: { orgId },
      relations: { creditRate: true },
    });
    if (link) {
      return { orgId, creditRate: this.mapper.toDomain(link.creditRate) };
    }
    return (await this.orgExists(orgId)) ? { orgId, creditRate: null } : null;
  }

  async findCreditsPerEuroByOrgId(orgId: UUID): Promise<number | null> {
    const row = await this.repository
      .createQueryBuilder('link')
      .innerJoin('link.creditRate', 'creditRate')
      .select('creditRate.creditsPerEuro', 'creditsPerEuro')
      .where('link.orgId = :orgId', { orgId })
      .getRawOne<{ creditsPerEuro: string }>();
    return row ? Number(row.creditsPerEuro) : null;
  }

  async assign(orgId: UUID, creditRateId: UUID): Promise<void> {
    try {
      await this.repository.upsert({ orgId, creditRateId }, ['orgId']);
    } catch (error) {
      if (this.violatesForeignKeyOf(error, 'orgId')) {
        throw new CreditRateOrgNotFoundError(orgId);
      }
      if (this.violatesForeignKeyOf(error, 'creditRateId')) {
        throw new CreditRateNotFoundError(creditRateId);
      }
      throw error;
    }
  }

  async assignDefault(orgId: UUID): Promise<UUID | null> {
    const manager = this.txHost.tx;
    // FOR KEY SHARE: a delete of the default that commits first makes the
    // SELECT skip it instead of failing the insert on the foreign key; one
    // that comes later waits and is then refused by the foreign key.
    const rows: { creditRateId: UUID }[] = await manager.query(
      `INSERT INTO ${tablePath(manager, OrgCreditRateRecord)} ("orgId", "creditRateId")
       SELECT $1, "id" FROM ${tablePath(manager, CreditRateRecord)}
       WHERE "isDefault"
       FOR KEY SHARE
       RETURNING "creditRateId"`,
      [orgId],
    );
    return rows.at(0)?.creditRateId ?? null;
  }

  async unassign(orgId: UUID): Promise<boolean> {
    const result = await this.repository.delete({ orgId });
    return (result.affected ?? 0) > 0 || (await this.orgExists(orgId));
  }

  async findOrgsByCreditRateId(
    creditRateId: UUID,
    { limit, offset }: PaginatedQueryParams,
  ): Promise<Paginated<CreditRateOrg> | null> {
    const orgs = this.repository
      .createQueryBuilder('link')
      .innerJoin('link.org', 'org')
      .where('link.creditRateId = :creditRateId', { creditRateId });
    const total = await orgs.getCount();
    if (total === 0 && !(await this.creditRateExists(creditRateId))) {
      return null;
    }
    const data = await orgs
      .select('org.id', 'id')
      .addSelect('org.name', 'name')
      .orderBy('org.name', 'ASC')
      .addOrderBy('org.id', 'ASC')
      .limit(limit)
      .offset(offset)
      .getRawMany<CreditRateOrg>();
    return new Paginated({ data, limit, offset, total });
  }

  async countOrgsByCreditRateId(creditRateId: UUID): Promise<number> {
    return await this.repository.count({ where: { creditRateId } });
  }

  private async orgExists(orgId: UUID): Promise<boolean> {
    return await this.txHost.tx
      .getRepository(OrgRecord)
      .exists({ where: { id: orgId } });
  }

  private async creditRateExists(creditRateId: UUID): Promise<boolean> {
    return await this.txHost.tx
      .getRepository(CreditRateRecord)
      .exists({ where: { id: creditRateId } });
  }

  private violatesForeignKeyOf(
    error: unknown,
    column: keyof OrgCreditRateRecord,
  ): boolean {
    const foreignKey = this.repository.metadata.foreignKeys.find((key) =>
      key.columns.some(({ propertyName }) => propertyName === column),
    );
    return isConstraintViolation(
      error,
      PG_FOREIGN_KEY_VIOLATION,
      foreignKey?.name,
    );
  }
}

function tablePath(
  manager: EntityManager,
  record: EntityTarget<ObjectLiteral>,
): string {
  const { schema, tableName } = manager.connection.getMetadata(record);
  const { driver } = manager.connection;
  return [schema, tableName]
    .filter((part): part is string => Boolean(part))
    .map((part) => driver.escape(part))
    .join('.');
}
