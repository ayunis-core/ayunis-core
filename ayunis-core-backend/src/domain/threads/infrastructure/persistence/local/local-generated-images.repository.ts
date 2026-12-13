import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { UUID } from 'crypto';
import type { GeneratedImage } from 'src/domain/threads/domain/generated-image.entity';
import { GeneratedImageRecord } from './schema/generated-image.record';
import { GeneratedImagesRepository } from 'src/domain/threads/application/ports/generated-images.repository.port';
import { GeneratedImageMapper } from './mappers/generated-image.mapper';

@Injectable()
export class LocalGeneratedImagesRepository extends GeneratedImagesRepository {
  constructor(
    @InjectRepository(GeneratedImageRecord)
    private readonly repo: Repository<GeneratedImageRecord>,
    private readonly mapper: GeneratedImageMapper,
  ) {
    super();
  }

  async save(image: GeneratedImage): Promise<GeneratedImage> {
    const record = this.mapper.toRecord(image);
    const saved = await this.repo.save(record);
    return this.mapper.toDomain(saved);
  }

  async findByIdAndThreadId(
    id: UUID,
    threadId: UUID,
  ): Promise<GeneratedImage | null> {
    const record = await this.repo.findOne({ where: { id, threadId } });
    return record ? this.mapper.toDomain(record) : null;
  }

  async findManyByThreadId(threadId: UUID): Promise<GeneratedImage[]> {
    const records = await this.repo.find({ where: { threadId } });
    return records.map((record) => this.mapper.toDomain(record));
  }
}
