import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { ArrayOverlap, Not, Repository } from 'typeorm';
import { UUID } from 'crypto';
import {
  FindOneModelParams,
  ModelsRepository,
} from 'src/domain/models/application/ports/models.repository';
import { Model } from 'src/domain/models/domain/model.entity';
import {
  EmbeddingModelRecord,
  ImageGenerationModelRecord,
  LanguageModelRecord,
  ModelRecord,
  OcrModelRecord,
} from './schema/model.record';
import { ModelMapper } from './mappers/model.mapper';
import { LanguageModel } from 'src/domain/models/domain/models/language.model';
import { EmbeddingModel } from 'src/domain/models/domain/models/embedding.model';
import { ImageGenerationModel } from 'src/domain/models/domain/models/image-generation.model';
import { OcrModel } from 'src/domain/models/domain/models/ocr.model';
import { ModelAliasAlreadyExistsError } from 'src/domain/models/application/model-alias.errors';
import {
  ModelAlreadyExistsError,
  ModelReferencedByUsageError,
} from 'src/domain/models/application/models.errors';

const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const MODEL_KEY_UNIQUE_CONSTRAINT = 'IDX_7c11834d93fa8eaf208a48d66a';
const USAGE_MODEL_FOREIGN_KEY = 'FK_523206731b52aa6170a99d10bbf';

function isConstraintViolation(
  error: unknown,
  code: string,
  constraint: string,
): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const record = error as Record<string, unknown>;
  const driverError = record.driverError as Record<string, unknown> | undefined;
  return (
    (driverError?.code ?? record.code) === code &&
    (driverError?.constraint ?? record.constraint) === constraint
  );
}

function isModelKeyUniqueConstraintViolation(error: unknown): boolean {
  return isConstraintViolation(
    error,
    PG_UNIQUE_VIOLATION,
    MODEL_KEY_UNIQUE_CONSTRAINT,
  );
}

function isUsageModelForeignKeyViolation(error: unknown): boolean {
  return isConstraintViolation(
    error,
    PG_FOREIGN_KEY_VIOLATION,
    USAGE_MODEL_FOREIGN_KEY,
  );
}

@Injectable()
export class LocalModelsRepository extends ModelsRepository {
  private readonly logger = new Logger(LocalModelsRepository.name);

  constructor(
    @InjectRepository(ModelRecord)
    private readonly localModelRepository: Repository<ModelRecord>,
    private readonly localModelMapper: ModelMapper,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  async findAll(): Promise<Model[]> {
    this.logger.log('findAll');

    const modelRecords = await this.localModelRepository.find();

    return modelRecords.map((modelRecord) =>
      this.localModelMapper.toDomain(modelRecord),
    );
  }

  async findOne(params: FindOneModelParams): Promise<Model | undefined> {
    this.logger.log(params, 'findOne');

    const where =
      'id' in params
        ? { id: params.id }
        : { name: params.name, provider: params.provider };

    const model = await this.localModelRepository.findOne({ where });

    return model ? this.localModelMapper.toDomain(model) : undefined;
  }

  async withCatalogModelLocked<Result>(
    id: UUID,
    operation: (model: Model | undefined) => Promise<Result>,
  ): Promise<Result> {
    this.logger.log({ id }, 'withCatalogModelLocked');

    return await this.txHost.withTransaction(async () => {
      const record = await this.txHost.tx.findOne(ModelRecord, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      const model = record ? this.localModelMapper.toDomain(record) : undefined;
      return await operation(model);
    });
  }

  async findOneLanguage(id: UUID): Promise<LanguageModel | undefined> {
    const model = await this.localModelRepository.findOneBy({
      id,
    });
    if (!model || !(model instanceof LanguageModelRecord)) {
      return undefined;
    }
    return this.localModelMapper.toDomain(model) as LanguageModel;
  }

  async findOneEmbedding(id: UUID): Promise<EmbeddingModel | undefined> {
    const model = await this.localModelRepository.findOneBy({
      id,
    });
    if (!model || !(model instanceof EmbeddingModelRecord)) {
      return undefined;
    }
    return this.localModelMapper.toDomain(model) as EmbeddingModel;
  }

  async findOneImageGeneration(
    id: UUID,
  ): Promise<ImageGenerationModel | undefined> {
    const model = await this.localModelRepository.findOneBy({
      id,
    });
    if (!model || !(model instanceof ImageGenerationModelRecord)) {
      return undefined;
    }
    return this.localModelMapper.toDomain(model);
  }

  async findOneOcr(id: UUID): Promise<OcrModel | undefined> {
    const model = await this.localModelRepository.findOneBy({
      id,
    });
    if (!model || !(model instanceof OcrModelRecord)) {
      return undefined;
    }
    return this.localModelMapper.toDomain(model);
  }

  async save(model: Model): Promise<void> {
    this.logger.log(
      {
        modelName: model.name,
        modelProvider: model.provider,
        displayName: model.displayName,
      },
      'save',
    );

    const modelEntity = this.localModelMapper.toRecord(model);
    try {
      await this.txHost.withTransaction(async () => {
        if (model instanceof LanguageModel) {
          await this.assertAliasesAvailable(model);
        }
        await this.txHost.tx.save(modelEntity);
      });
    } catch (error) {
      if (isModelKeyUniqueConstraintViolation(error)) {
        throw new ModelAlreadyExistsError(model.name, model.provider);
      }
      throw error;
    }
  }

  private async assertAliasesAvailable(model: LanguageModel): Promise<void> {
    // No index keeps array elements unique across rows. Held until commit,
    // this lock makes a concurrent save of the same alias wait and then see it.
    await this.txHost.tx.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      ['model-aliases'],
    );
    const owners = await this.txHost.tx.find(LanguageModelRecord, {
      select: { id: true, aliases: true },
      where: { id: Not(model.id), aliases: ArrayOverlap(model.aliases) },
    });
    const ownedElsewhere = new Set(owners.flatMap(({ aliases }) => aliases));
    const taken = model.aliases.filter((alias) => ownedElsewhere.has(alias));
    if (taken.length > 0) {
      throw new ModelAliasAlreadyExistsError(taken);
    }
  }

  async delete(id: UUID): Promise<void> {
    this.logger.log({ id }, 'delete');

    try {
      const result = await this.txHost.tx.delete(ModelRecord, { id });
      if (result.affected === 0) {
        throw new Error(`Model with id ${id} not found`);
      }
    } catch (error) {
      if (isUsageModelForeignKeyViolation(error)) {
        throw new ModelReferencedByUsageError(id);
      }
      throw error;
    }
  }
}
