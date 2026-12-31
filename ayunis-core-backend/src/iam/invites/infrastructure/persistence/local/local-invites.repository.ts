import { Injectable, Logger } from '@nestjs/common';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import {
  EntityManager,
  Repository,
  In,
  IsNull,
  LessThanOrEqual,
} from 'typeorm';
import { UUID } from 'crypto';
import {
  InvitesRepository,
  InvitesPagination,
  InvitesFilters,
} from 'src/iam/invites/application/ports/invites.repository.port';
import { Invite } from 'src/iam/invites/domain/invite.entity';
import { InviteRecord } from 'src/iam/invites/infrastructure/persistence/local/schema/invite.record';
import { InviteMapper } from 'src/iam/invites/infrastructure/persistence/local/mappers/invite.mapper';
import { Paginated } from 'src/common/pagination/paginated.entity';
import { exactEmail } from 'src/common/db/exact-email.operator';
import { applySort } from 'src/common/db/apply-sort';
import type { Sort } from 'src/common/sorting/sort';
import { InvitesSortField } from 'src/iam/invites/domain/invites-sort-field.enum';

const INVITES_SORT_COLUMNS: Record<InvitesSortField, string> = {
  [InvitesSortField.EMAIL]: 'invite.email',
  [InvitesSortField.ROLE]: 'invite.role',
  [InvitesSortField.CREATED_AT]: 'invite.createdAt',
};

@Injectable()
export class LocalInvitesRepository implements InvitesRepository {
  private readonly logger = new Logger(LocalInvitesRepository.name);

  constructor(
    private readonly inviteMapper: InviteMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {}

  // Outside an active transaction txHost.tx resolves to the adapter's fallback
  // instance (dataSource.manager), so this is safe without a null check.
  private getManager(): EntityManager {
    return this.txHost.tx;
  }

  private get invites(): Repository<InviteRecord> {
    return this.getManager().getRepository(InviteRecord);
  }

  async create(invite: Invite): Promise<void> {
    this.logger.log(
      {
        inviteId: invite.id,
        email: invite.email,
        orgId: invite.orgId,
        role: invite.role,
        inviterId: invite.inviterId,
      },
      'create',
    );
    const entity = this.inviteMapper.toEntity(invite);
    await this.invites.save(entity);
    this.logger.debug({ inviteId: invite.id }, 'Invite created successfully');
  }

  async createMany(invites: Invite[]): Promise<void> {
    this.logger.log({ inviteCount: invites.length }, 'createMany');

    if (invites.length === 0) {
      return;
    }

    const entities = invites.map((invite) =>
      this.inviteMapper.toEntity(invite),
    );
    await this.invites.save(entities);

    this.logger.debug(
      {
        inviteCount: invites.length,
      },
      'Invites created successfully',
    );
  }

  async findOne(id: UUID): Promise<Invite | null> {
    this.logger.log({ id }, 'findOne');
    const entity = await this.invites.findOne({
      where: { id },
      relations: { inviteTeams: true },
    });

    if (!entity) {
      this.logger.debug({ id }, 'Invite not found');
      return null;
    }

    return this.inviteMapper.toDomain(entity);
  }

  async findByOrgIdPaginated(
    orgId: UUID,
    pagination: InvitesPagination,
    filters: InvitesFilters,
    sort: Sort<InvitesSortField>,
  ): Promise<Paginated<Invite>> {
    this.logger.log(
      {
        orgId,
        limit: pagination.limit,
        offset: pagination.offset,
        input: filters.search,
        sort,
      },
      'findByOrgIdPaginated',
    );

    const queryBuilder = applySort(
      this.invites
        .createQueryBuilder('invite')
        .leftJoinAndSelect('invite.inviteTeams', 'inviteTeam')
        .leftJoinAndSelect('inviteTeam.team', 'team', 'team.orgId = :orgId', {
          orgId,
        })
        .where('invite.orgId = :orgId', { orgId }),
      INVITES_SORT_COLUMNS,
      sort,
      'invite.id',
    );

    if (filters.onlyPending) {
      queryBuilder.andWhere('invite.acceptedAt IS NULL');
    }

    if (filters.search) {
      queryBuilder.andWhere('invite.email ILIKE :search', {
        search: `%${filters.search}%`,
      });
    }

    const total = await queryBuilder.getCount();

    queryBuilder.skip(pagination.offset).take(pagination.limit);

    const inviteRecords = await queryBuilder.getMany();
    const invites = inviteRecords.map((record) =>
      this.inviteMapper.toDomain(record),
    );

    return new Paginated<Invite>({
      data: invites,
      limit: pagination.limit,
      offset: pagination.offset,
      total,
    });
  }

  async findOneByEmail(email: string): Promise<Invite | null> {
    this.logger.log({ email }, 'findOneByEmail');
    // Match the single invite row for this email regardless of acceptance
    // state. invites.email is globally unique, so there is at most one row.
    // Deletion paths (delete-user, delete-invite-by-email) rely on this to
    // clean up already-accepted invites; filtering on acceptedAt would leave
    // them orphaned and block re-inviting the same email (AYC-299).
    const entity = await this.invites.findOne({
      where: { email: exactEmail(email) },
      relations: { inviteTeams: true },
    });
    if (!entity) {
      this.logger.debug({ email }, 'Invite not found by email');
      return null;
    }
    return this.inviteMapper.toDomain(entity);
  }

  async findOneByEmailAndOrg(
    email: string,
    orgId: UUID,
  ): Promise<Invite | null> {
    this.logger.log({ email, orgId }, 'findOneByEmailAndOrg');
    const entity = await this.invites.findOne({
      where: { email: exactEmail(email), orgId, acceptedAt: IsNull() },
      relations: { inviteTeams: true },
    });
    if (!entity) {
      this.logger.debug({ email, orgId }, 'Invite not found by email and org');
      return null;
    }
    return this.inviteMapper.toDomain(entity);
  }

  async findByEmails(emails: string[]): Promise<Invite[]> {
    this.logger.log({ emailCount: emails.length }, 'findByEmails');

    if (emails.length === 0) {
      return [];
    }

    // invites.email carries a GLOBAL unique constraint, so at most one invite
    // row can exist per email across all orgs. Look invites up globally,
    // case-insensitively, and regardless of organization or acceptance status:
    // a pending invite in another org or an orphaned accepted invite is
    // invisible to an org-scoped lookup yet still makes the batch insert fail
    // with a DB unique violation, surfacing as a generic 500 instead of a
    // clear validation error (AYC-735).
    const lowerEmails = emails.map((e) => e.toLowerCase());

    const entities = await this.invites
      .createQueryBuilder('invite')
      .where('LOWER(invite.email) IN (:...emails)', { emails: lowerEmails })
      .getMany();

    this.logger.debug(
      {
        requestedCount: emails.length,
        foundCount: entities.length,
      },
      'Found invites by emails',
    );

    return entities.map((entity) => this.inviteMapper.toDomain(entity));
  }

  async findExpiredPendingByOrg(orgId: UUID, now: Date): Promise<Invite[]> {
    this.logger.log({ orgId }, 'findExpiredPendingByOrg');
    const entities = await this.invites.find({
      where: { orgId, acceptedAt: IsNull(), expiresAt: LessThanOrEqual(now) },
      relations: { inviteTeams: true },
    });
    return entities.map((entity) => this.inviteMapper.toDomain(entity));
  }

  async accept(id: UUID): Promise<boolean> {
    this.logger.log({ id }, 'accept');

    const result = await this.invites.update(
      { id, acceptedAt: IsNull() },
      { acceptedAt: new Date() },
    );

    this.logger.debug({ id }, 'Invite accepted successfully');
    return result.affected === 1;
  }

  async expirePendingByIds(ids: UUID[], expiresAt: Date): Promise<void> {
    this.logger.log({ inviteCount: ids.length }, 'expirePendingByIds');
    if (ids.length === 0) {
      return;
    }
    await this.invites.update(
      { id: In(ids), acceptedAt: IsNull() },
      { expiresAt },
    );
  }

  async delete(id: UUID): Promise<void> {
    this.logger.log({ id }, 'delete');
    await this.invites.delete(id);
    this.logger.debug({ id }, 'Invite deleted successfully');
  }

  async deletePendingByIdAndOrg(id: UUID, orgId: UUID): Promise<boolean> {
    this.logger.log({ id, orgId }, 'deletePendingByIdAndOrg');
    const result = await this.invites.delete({
      id,
      orgId,
      acceptedAt: IsNull(),
    });
    return (result.affected ?? 0) > 0;
  }

  async deletePendingByIds(ids: UUID[]): Promise<UUID[]> {
    this.logger.log({ inviteCount: ids.length }, 'deletePendingByIds');
    if (ids.length === 0) {
      return [];
    }
    const result = await this.invites
      .createQueryBuilder()
      .delete()
      .where({ id: In(ids), acceptedAt: IsNull() })
      .returning('id')
      .execute();
    return (result.raw as Pick<InviteRecord, 'id'>[]).map(({ id }) => id);
  }

  async deleteAllPendingByOrg(orgId: UUID): Promise<number> {
    this.logger.log({ orgId }, 'deleteAllPendingByOrg');

    const result = await this.invites.delete({
      orgId,
      acceptedAt: IsNull(), // Only delete pending invites (not accepted)
    });

    const deletedCount = result.affected ?? 0;
    this.logger.debug(
      {
        orgId,
        count: deletedCount,
      },
      'Pending invites deleted',
    );
    return deletedCount;
  }

  async deletePendingExpiredBefore(cutoff: Date): Promise<number> {
    this.logger.log({ cutoff }, 'deletePendingExpiredBefore');

    const result = await this.invites.delete({
      acceptedAt: IsNull(),
      expiresAt: LessThan(cutoff),
    });

    return result.affected ?? 0;
  }
}
