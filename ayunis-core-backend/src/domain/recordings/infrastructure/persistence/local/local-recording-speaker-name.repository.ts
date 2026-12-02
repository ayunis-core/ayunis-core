import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID, type UUID } from 'crypto';
import { Repository, type EntityManager } from 'typeorm';
import { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository';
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

  async findByRecordingId(recordingId: UUID): Promise<Map<string, string>> {
    const records = await this.repository.find({
      select: { label: true, name: true },
      where: { recordingId },
    });
    return new Map(records.map(({ label, name }) => [label, name]));
  }

  async findByRecordingIds(
    recordingIds: UUID[],
  ): Promise<Map<UUID, Map<string, string>>> {
    const names = new Map<UUID, Map<string, string>>();
    if (recordingIds.length === 0) return names;
    // One array parameter, so the number of recordings is not capped by the
    // bind parameters of a statement.
    const records = await this.repository
      .createQueryBuilder('speaker')
      .select('speaker.recordingId', 'recordingId')
      .addSelect('speaker.label', 'label')
      .addSelect('speaker.name', 'name')
      .where('speaker.recordingId = ANY(:recordingIds)', { recordingIds })
      .getRawMany<{ recordingId: UUID; label: string; name: string }>();
    for (const { recordingId, label, name } of records) {
      const recording = names.get(recordingId) ?? new Map<string, string>();
      recording.set(label, name);
      names.set(recordingId, recording);
    }
    return names;
  }

  async setName(recordingId: UUID, label: string, name: string): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .insert()
      .values({ id: randomUUID(), recordingId, label, name })
      .orUpdate(['name', 'updatedAt'], ['recordingId', 'label'])
      .execute();
  }

  async clearName(recordingId: UUID, label: string): Promise<void> {
    await this.repository.delete({ recordingId, label });
  }
}
