import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID, type UUID } from 'crypto';
import { Repository, type EntityManager } from 'typeorm';
import type { SpeakerName } from 'src/domain/recordings/application/models/recording-speaker.model';
import { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import { RecordingSpeakerNameRecord } from './schema/recording-speaker-name.record';

@Injectable()
export class LocalRecordingSpeakerNameRepository extends RecordingSpeakerNameRepository {
  constructor(
    @InjectRepository(RecordingSpeakerNameRecord)
    private readonly defaultRepository: Repository<RecordingSpeakerNameRecord>,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repository(): Repository<RecordingSpeakerNameRecord> {
    const transactionManager = this.txHost.tx as EntityManager | undefined;
    return (
      transactionManager?.getRepository(RecordingSpeakerNameRecord) ??
      this.defaultRepository
    );
  }

  async findByRecordingId(
    recordingId: UUID,
  ): Promise<Map<string, SpeakerName>> {
    const records = await this.repository.find({
      select: { label: true, name: true, suggested: true },
      where: { recordingId },
    });
    return new Map(
      records.map(({ label, name, suggested }) => [label, { name, suggested }]),
    );
  }

  async findByRecordingIds(
    recordingIds: UUID[],
  ): Promise<Map<UUID, Map<string, SpeakerName>>> {
    const names = new Map<UUID, Map<string, SpeakerName>>();
    if (recordingIds.length === 0) return names;
    // One array parameter, so the number of recordings is not capped by the
    // bind parameters of a statement.
    const records = await this.repository
      .createQueryBuilder('speaker')
      .select('speaker.recordingId', 'recordingId')
      .addSelect('speaker.label', 'label')
      .addSelect('speaker.name', 'name')
      .addSelect('speaker.suggested', 'suggested')
      .where('speaker.recordingId = ANY(:recordingIds)', { recordingIds })
      .getRawMany<{
        recordingId: UUID;
        label: string;
        name: string;
        suggested: boolean;
      }>();
    for (const { recordingId, label, name, suggested } of records) {
      const recording =
        names.get(recordingId) ?? new Map<string, SpeakerName>();
      recording.set(label, { name, suggested });
      names.set(recordingId, recording);
    }
    return names;
  }

  async setName(recordingId: UUID, label: string, name: string): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .insert()
      .values({ id: randomUUID(), recordingId, label, name, suggested: false })
      .orUpdate(['name', 'suggested', 'updatedAt'], ['recordingId', 'label'])
      .execute();
  }

  async suggestNames(
    recordingId: UUID,
    names: Map<string, string>,
  ): Promise<void> {
    if (names.size === 0) return;
    await this.repository
      .createQueryBuilder()
      .insert()
      .values(
        [...names].map(([label, name]) => ({
          id: randomUUID(),
          recordingId,
          label,
          name,
          suggested: true,
        })),
      )
      .orIgnore()
      .execute();
  }

  async clearName(recordingId: UUID, label: string): Promise<void> {
    await this.repository.delete({ recordingId, label });
  }
}
