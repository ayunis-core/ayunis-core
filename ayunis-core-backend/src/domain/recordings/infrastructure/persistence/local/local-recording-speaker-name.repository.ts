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
