import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, type EntityManager } from 'typeorm';
import type { UUID } from 'crypto';
import { CreditLimitRepository } from 'src/iam/credit-limits/application/ports/credit-limit.repository.port';
import { CreditLimit } from 'src/iam/credit-limits/domain/credit-limit.entity';
import type { DefaultUserCreditLimit } from 'src/iam/credit-limits/domain/default-user-credit-limit.entity';
import type { ApiKeyCreditLimit } from 'src/iam/credit-limits/domain/api-key-credit-limit.entity';
import type { TeamCreditLimit } from 'src/iam/credit-limits/domain/team-credit-limit.entity';
import type { UserCreditLimit } from 'src/iam/credit-limits/domain/user-credit-limit.entity';
import {
  ApiKeyCreditLimitRecord,
  CreditLimitRecord,
  DefaultUserCreditLimitRecord,
  TeamCreditLimitRecord,
  UserCreditLimitRecord,
} from './schema/credit-limit.record';
import { CreditLimitMapper } from './mappers/credit-limit.mapper';

@Injectable()
export class LocalCreditLimitRepository extends CreditLimitRepository {
  constructor(
    @InjectRepository(CreditLimitRecord)
    private readonly defaultRepository: Repository<CreditLimitRecord>,
    @InjectRepository(UserCreditLimitRecord)
    private readonly defaultUserLimitRepository: Repository<UserCreditLimitRecord>,
    @InjectRepository(TeamCreditLimitRecord)
    private readonly defaultTeamRepository: Repository<TeamCreditLimitRecord>,
    @InjectRepository(ApiKeyCreditLimitRecord)
    private readonly defaultApiKeyRepository: Repository<ApiKeyCreditLimitRecord>,
    @InjectRepository(DefaultUserCreditLimitRecord)
    private readonly defaultOrgUserRepository: Repository<DefaultUserCreditLimitRecord>,
    private readonly mapper: CreditLimitMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repository(): Repository<CreditLimitRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return manager?.getRepository(CreditLimitRecord) ?? this.defaultRepository;
  }

  private get userRepository(): Repository<UserCreditLimitRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return (
      manager?.getRepository(UserCreditLimitRecord) ??
      this.defaultUserLimitRepository
    );
  }

  private get teamRepository(): Repository<TeamCreditLimitRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return (
      manager?.getRepository(TeamCreditLimitRecord) ??
      this.defaultTeamRepository
    );
  }

  private get apiKeyRepository(): Repository<ApiKeyCreditLimitRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return (
      manager?.getRepository(ApiKeyCreditLimitRecord) ??
      this.defaultApiKeyRepository
    );
  }

  private get defaultUserRepository(): Repository<DefaultUserCreditLimitRecord> {
    const manager = this.txHost.tx as EntityManager | undefined;
    return (
      manager?.getRepository(DefaultUserCreditLimitRecord) ??
      this.defaultOrgUserRepository
    );
  }

  async save<T extends CreditLimit>(limit: T): Promise<T> {
    const record = this.mapper.toRecord(limit);
    const saved = await this.repository.save(record);
    return this.mapper.toDomain(saved) as T;
  }

  async findUserLimits(orgId: UUID): Promise<UserCreditLimit[]> {
    const records = await this.userRepository.find({ where: { orgId } });
    return records.map((record) => this.mapper.toUserDomain(record));
  }

  async findTeamLimits(orgId: UUID): Promise<TeamCreditLimit[]> {
    const records = await this.teamRepository.find({ where: { orgId } });
    return records.map((record) => this.mapper.toTeamDomain(record));
  }

  async findApiKeyLimits(orgId: UUID): Promise<ApiKeyCreditLimit[]> {
    const records = await this.apiKeyRepository.find({ where: { orgId } });
    return records.map((record) => this.mapper.toApiKeyDomain(record));
  }

  async findByUserId(
    orgId: UUID,
    userId: UUID,
  ): Promise<UserCreditLimit | null> {
    const record = await this.userRepository.findOne({
      where: { orgId, userId },
    });
    return record ? this.mapper.toUserDomain(record) : null;
  }

  async findByTeamId(
    orgId: UUID,
    teamId: UUID,
  ): Promise<TeamCreditLimit | null> {
    const record = await this.teamRepository.findOne({
      where: { orgId, teamId },
    });
    return record ? this.mapper.toTeamDomain(record) : null;
  }

  async findByTeamIds(
    orgId: UUID,
    teamIds: UUID[],
  ): Promise<TeamCreditLimit[]> {
    if (teamIds.length === 0) {
      return [];
    }
    const records = await this.teamRepository.find({
      where: { orgId, teamId: In(teamIds) },
    });
    return records.map((record) => this.mapper.toTeamDomain(record));
  }

  async findByApiKeyId(
    orgId: UUID,
    apiKeyId: UUID,
  ): Promise<ApiKeyCreditLimit | null> {
    const record = await this.apiKeyRepository.findOne({
      where: { orgId, apiKeyId },
    });
    return record ? this.mapper.toApiKeyDomain(record) : null;
  }

  async findDefaultUserLimit(
    orgId: UUID,
  ): Promise<DefaultUserCreditLimit | null> {
    const record = await this.defaultUserRepository.findOne({
      where: { orgId },
    });
    return record ? this.mapper.toDefaultUserDomain(record) : null;
  }

  async deleteDefaultUserLimit(orgId: UUID): Promise<void> {
    await this.defaultUserRepository.delete({ orgId });
  }

  async deleteByUserId(orgId: UUID, userId: UUID): Promise<void> {
    await this.userRepository.delete({ orgId, userId });
  }

  async deleteByTeamId(orgId: UUID, teamId: UUID): Promise<void> {
    await this.teamRepository.delete({ orgId, teamId });
  }

  async deleteByApiKeyId(orgId: UUID, apiKeyId: UUID): Promise<void> {
    await this.apiKeyRepository.delete({ orgId, apiKeyId });
  }

  async deleteByOrg(orgId: UUID): Promise<void> {
    await this.repository.delete({ orgId });
  }
}
