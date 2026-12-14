import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import { FindUnreferencedSourceIdsQuery } from './find-unreferenced-source-ids.query';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { ApplicationError } from 'src/common/errors/base.error';

// Centralises cross-module reachability in the sources domain: callers pass
// candidate IDs (e.g. from a threads-side stale query) and get back the subset
// that are not attached to any skill, knowledge base or (unless the caller
// proved those stale) thread. Keeps skill schema
// knowledge out of other modules' adapters.
@Injectable()
export class FindUnreferencedSourceIdsUseCase {
  private readonly logger = new Logger(FindUnreferencedSourceIdsUseCase.name);

  constructor(private readonly sourceRepository: SourceRepository) {}

  async execute(query: FindUnreferencedSourceIdsQuery): Promise<UUID[]> {
    this.logger.log(
      {
        candidateCount: query.candidateIds.length,
        olderThan: query.olderThan,
      },
      'execute',
    );

    if (query.candidateIds.length === 0) {
      return [];
    }

    try {
      return await this.sourceRepository.findUnreferencedIds(
        query.candidateIds,
        query.olderThan,
        query.ignoreThreadAssignments,
      );
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error(
        {
          err: error as Error,
        },
        'Error finding unreferenced source IDs',
      );
      throw new UnexpectedSourceError(
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }
}
