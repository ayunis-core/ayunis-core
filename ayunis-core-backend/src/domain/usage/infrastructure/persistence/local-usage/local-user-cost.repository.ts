import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { UUID } from 'crypto';
import { UserCostRepository } from 'src/domain/usage/application/ports/user-cost.repository.port';
import type { CostEntry } from 'src/domain/usage/domain/cost-window';
import { AttributionType } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageRecord } from './schema/usage.record';

@Injectable()
export class LocalUserCostRepository extends UserCostRepository {
  constructor(
    @InjectRepository(UsageRecord)
    private readonly usageRepository: Repository<UsageRecord>,
  ) {
    super();
  }

  async sumCostSince(
    organizationId: UUID,
    userId: UUID,
    starts: Date[],
  ): Promise<number[]> {
    if (starts.length === 0) return [];

    const earliest = new Date(Math.min(...starts.map((s) => s.getTime())));
    const query = this.userEntriesAfter(organizationId, userId, earliest);
    starts.forEach((start, index) => {
      const sum = `COALESCE(SUM(usage.cost) FILTER (WHERE usage.createdAt > :start${index}), 0)`;
      if (index === 0) query.select(sum, `cost${index}`);
      else query.addSelect(sum, `cost${index}`);
      query.setParameter(`start${index}`, start);
    });
    const row = await query.getRawOne<Record<string, string>>();

    return starts.map((_, index) => parseFloat(row?.[`cost${index}`] ?? '0'));
  }

  async findCostEntriesSince(
    organizationId: UUID,
    userId: UUID,
    start: Date,
  ): Promise<CostEntry[]> {
    const rows = await this.userEntriesAfter(organizationId, userId, start)
      .select('usage.createdAt', 'createdAt')
      .addSelect('usage.cost', 'cost')
      .andWhere('usage.cost > 0')
      .orderBy('usage.createdAt', 'ASC')
      .addOrderBy('usage.id', 'ASC')
      .getRawMany<{ createdAt: Date; cost: string }>();

    return rows.map((row) => ({
      createdAt: row.createdAt,
      costEur: parseFloat(row.cost),
    }));
  }

  private userEntriesAfter(organizationId: UUID, userId: UUID, start: Date) {
    return this.usageRepository
      .createQueryBuilder('usage')
      .where('usage.organizationId = :organizationId', { organizationId })
      .andWhere('usage.attributionType = :user', { user: AttributionType.USER })
      .andWhere('usage.userId = :userId', { userId })
      .andWhere('usage.createdAt > :after', { after: start });
  }
}
