import { Injectable, Logger } from '@nestjs/common';
import { ApplicationError } from 'src/common/errors/base.error';
import type { Source } from 'src/domain/sources/domain/source.entity';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { GetSourcesByKnowledgeBaseIdQuery } from './get-sources-by-knowledge-base-id.query';

@Injectable()
export class GetSourcesByKnowledgeBaseIdUseCase {
  private readonly logger = new Logger(GetSourcesByKnowledgeBaseIdUseCase.name);

  constructor(private readonly sourceRepository: SourceRepository) {}

  async execute(query: GetSourcesByKnowledgeBaseIdQuery): Promise<Source[]> {
    this.logger.log(
      {
        knowledgeBaseId: query.knowledgeBaseId,
      },
      'Finding sources by knowledge base ID',
    );

    try {
      return await this.sourceRepository.findByKnowledgeBaseId(
        query.knowledgeBaseId,
      );
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error(
        {
          err: error as Error,
        },
        'Error finding sources by knowledge base ID',
      );
      throw new UnexpectedSourceError(
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }
}
