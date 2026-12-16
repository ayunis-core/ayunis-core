import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID, type UUID } from 'crypto';
import {
  In,
  Repository,
  type EntityManager,
  type FindOptionsOrder,
} from 'typeorm';
import {
  RecordingSummaryRepository,
  type GeneratedRecordingSummary,
  type RecordingSummaryRun,
} from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import type { RecordingSummaryFailure } from 'src/domain/recordings/domain/recording-summary-failure.enum';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import type {
  CopiedRecordingTemplate,
  RecordingSummary,
} from 'src/domain/recordings/domain/recording-summary.entity';
import { RecordingSummaryMapper } from './mappers/recording-summary.mapper';
import { RecordingSummaryRecord } from './schema/recording-summary.record';

const IN_PROGRESS = [
  RecordingSummaryStatus.PENDING,
  RecordingSummaryStatus.RUNNING,
];

const SET_ORDER: FindOptionsOrder<RecordingSummaryRecord> = {
  createdWithRecording: 'DESC',
  createdAt: 'ASC',
  id: 'ASC',
};

function templateColumns(
  template: CopiedRecordingTemplate | null,
): Pick<
  RecordingSummaryRecord,
  'builtInTemplate' | 'templateId' | 'templateName' | 'templateInstructions'
> {
  return {
    builtInTemplate: template === null,
    templateId: template?.templateId ?? null,
    templateName: template?.name ?? null,
    templateInstructions: template?.instructions ?? null,
  };
}

@Injectable()
export class LocalRecordingSummaryRepository extends RecordingSummaryRepository {
  constructor(
    @InjectRepository(RecordingSummaryRecord)
    private readonly defaultRepository: Repository<RecordingSummaryRecord>,
    private readonly mapper: RecordingSummaryMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repository(): Repository<RecordingSummaryRecord> {
    const transactionManager = this.txHost.tx as EntityManager | undefined;
    return (
      transactionManager?.getRepository(RecordingSummaryRecord) ??
      this.defaultRepository
    );
  }

  async findOfRecording(
    recordingId: UUID,
    summaryId: UUID,
    options?: { lock?: boolean },
  ): Promise<RecordingSummary | null> {
    const record = await this.repository.findOne({
      where: { id: summaryId, recordingId },
      ...(options?.lock
        ? { lock: { mode: 'pessimistic_write' as const } }
        : {}),
    });
    return record ? this.mapper.toDomain(record) : null;
  }

  async findByRecordingId(recordingId: UUID): Promise<RecordingSummary[]> {
    const records = await this.repository.find({
      where: { recordingId },
      order: SET_ORDER,
    });
    return records.map((record) => this.mapper.toDomain(record));
  }

  async findByRecordingIds(
    recordingIds: UUID[],
  ): Promise<Map<UUID, RecordingSummary[]>> {
    if (recordingIds.length === 0) return new Map();
    const records = await this.repository.find({
      select: {
        id: true,
        recordingId: true,
        builtInTemplate: true,
        templateId: true,
        templateName: true,
        templateInstructions: true,
        createdWithRecording: true,
        runId: true,
        status: true,
        triggeredByUserId: true,
        modelId: true,
        modelName: true,
        generatedAt: true,
        failure: true,
        createdAt: true,
      },
      where: { recordingId: In(recordingIds) },
      order: SET_ORDER,
    });
    const byRecording = new Map<UUID, RecordingSummary[]>();
    for (const record of records) {
      const summaries = byRecording.get(record.recordingId) ?? [];
      summaries.push(this.mapper.toDomain(record));
      byRecording.set(record.recordingId, summaries);
    }
    return byRecording;
  }

  async createPending(
    recordingId: UUID,
    runId: UUID,
    triggeredByUserId: UUID,
    template: CopiedRecordingTemplate | null,
  ): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .insert()
      .into(RecordingSummaryRecord)
      .values({
        id: randomUUID(),
        recordingId,
        ...templateColumns(template),
        createdWithRecording: true,
        runId,
        status: RecordingSummaryStatus.PENDING,
        triggeredByUserId,
      })
      .orIgnore()
      .execute();
  }

  async createAdded(
    recordingId: UUID,
    runId: UUID,
    triggeredByUserId: UUID,
    template: CopiedRecordingTemplate | null,
  ): Promise<RecordingSummary | null> {
    const result = await this.repository
      .createQueryBuilder()
      .insert()
      .into(RecordingSummaryRecord)
      .values({
        id: randomUUID(),
        recordingId,
        ...templateColumns(template),
        createdWithRecording: false,
        runId,
        status: RecordingSummaryStatus.PENDING,
        triggeredByUserId,
      })
      .orIgnore()
      .returning('*')
      .execute();
    const rows = result.raw as RecordingSummaryRecord[];
    return rows.length > 0 ? this.mapper.toDomain(rows[0]) : null;
  }

  async delete(summaryId: UUID): Promise<void> {
    await this.repository.delete({ id: summaryId });
  }

  async findPendingForAudio(audioSourceId: UUID): Promise<RecordingSummary[]> {
    const records = await this.repository
      .createQueryBuilder('summary')
      .innerJoin(
        'sources',
        'audio',
        'audio."recordingId" = summary."recordingId"',
      )
      .where('audio.id = :audioSourceId', { audioSourceId })
      .andWhere('summary.status = :status', {
        status: RecordingSummaryStatus.PENDING,
      })
      .orderBy('summary.createdWithRecording', 'DESC')
      .addOrderBy('summary.createdAt', 'ASC')
      .getMany();
    return records.map((record) => this.mapper.toDomain(record));
  }

  restartFailed(
    summaryId: UUID,
    runId: UUID,
    triggeredByUserId: UUID,
  ): Promise<RecordingSummary | null> {
    return this.updateReturning(
      {
        status: RecordingSummaryStatus.PENDING,
        runId,
        triggeredByUserId,
        failure: null,
      },
      { summaryId, statuses: [RecordingSummaryStatus.FAILED] },
    );
  }

  claim(run: RecordingSummaryRun): Promise<RecordingSummary | null> {
    // A run left running by a worker that died is claimed again on redelivery.
    return this.updateReturning(
      { status: RecordingSummaryStatus.RUNNING },
      { ...run, statuses: IN_PROGRESS },
    );
  }

  async saveContent(
    run: RecordingSummaryRun,
    { content, modelId, modelName, generatedAt }: GeneratedRecordingSummary,
  ): Promise<boolean> {
    return (
      (await this.updateReturning(
        { content, modelId, modelName, generatedAt },
        { ...run, statuses: [RecordingSummaryStatus.RUNNING] },
      )) !== null
    );
  }

  async replaceContent(summaryId: UUID, content: string): Promise<boolean> {
    return (
      (await this.updateReturning(
        { content },
        { summaryId, statuses: [RecordingSummaryStatus.READY] },
      )) !== null
    );
  }

  async markReady(run: RecordingSummaryRun): Promise<boolean> {
    return (
      (await this.updateReturning(
        { status: RecordingSummaryStatus.READY },
        {
          ...run,
          statuses: [RecordingSummaryStatus.RUNNING],
          withContent: true,
        },
      )) !== null
    );
  }

  async markFailed(
    run: RecordingSummaryRun,
    failure: RecordingSummaryFailure,
  ): Promise<boolean> {
    return (
      (await this.updateReturning(
        { status: RecordingSummaryStatus.FAILED, failure },
        { ...run, statuses: IN_PROGRESS },
      )) !== null
    );
  }

  private async updateReturning(
    values: Partial<RecordingSummaryRecord>,
    where: {
      summaryId?: UUID;
      runId?: UUID;
      statuses: RecordingSummaryStatus[];
      withContent?: boolean;
    },
  ): Promise<RecordingSummary | null> {
    if (!where.summaryId && !where.runId) {
      throw new Error('A summary write needs its summary or run');
    }
    const query = this.repository
      .createQueryBuilder()
      .update(RecordingSummaryRecord)
      .set(values)
      .where('status IN (:...statuses)', { statuses: where.statuses });
    if (where.summaryId) {
      query.andWhere('id = :summaryId', { summaryId: where.summaryId });
    }
    if (where.runId) query.andWhere('"runId" = :runId', { runId: where.runId });
    if (where.withContent) query.andWhere('content IS NOT NULL');
    const result = await query.returning('*').execute();
    const rows = result.raw as RecordingSummaryRecord[];
    return rows.length > 0 ? this.mapper.toDomain(rows[0]) : null;
  }
}
