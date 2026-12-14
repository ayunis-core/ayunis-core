import { Injectable, Logger } from '@nestjs/common';
import { Source } from 'src/domain/sources/domain/source.entity';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import { GetSourceByIdQuery } from './get-source-by-id.query';
import { SourceNotFoundError } from 'src/domain/sources/application/sources.errors';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { ApplicationError } from 'src/common/errors/base.error';

@Injectable()
export class GetSourceByIdUseCase {
  private readonly logger = new Logger(GetSourceByIdUseCase.name);

  constructor(private readonly sourceRepository: SourceRepository) {}

  async execute(query: GetSourceByIdQuery): Promise<Source> {
    this.logger.log({ id: query.sourceId }, 'execute');
    try {
      const source = await this.sourceRepository.findById(query.sourceId);
      if (!source) {
        throw new SourceNotFoundError(query.sourceId);
      }
      return source;
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error(
        {
          err: error as Error,
        },
        'Error getting source by ID',
      );
      throw new UnexpectedSourceError(
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }
}
