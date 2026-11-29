import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID, type UUID } from 'crypto';
import { Repository } from 'typeorm';
import type { ReleaseKeynoteState } from 'src/domain/release-keynotes/application/models/release-keynote-state';
import { ReleaseKeynoteViewsRepository } from 'src/domain/release-keynotes/application/ports/release-keynote-views.repository';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import { ReleaseKeynoteViewRecord } from './schema/release-keynote-view.record';

@Injectable()
export class LocalReleaseKeynoteViewsRepository extends ReleaseKeynoteViewsRepository {
  constructor(
    @InjectRepository(ReleaseKeynoteViewRecord)
    private readonly repo: Repository<ReleaseKeynoteViewRecord>,
  ) {
    super();
  }

  async findStateForUser(userId: UUID): Promise<ReleaseKeynoteState> {
    const [user, views] = await Promise.all([
      this.repo.manager.findOneOrFail(UserRecord, {
        where: { id: userId },
        select: { id: true, createdAt: true },
      }),
      this.repo.find({ where: { userId }, select: { keynoteKey: true } }),
    ]);
    return {
      joinedAt: user.createdAt,
      seenKeys: views.map((view) => view.keynoteKey),
    };
  }

  async markSeen(userId: UUID, keynoteKey: string): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .insert()
      .values({ id: randomUUID(), userId, keynoteKey })
      .orIgnore()
      .execute();
  }
}
