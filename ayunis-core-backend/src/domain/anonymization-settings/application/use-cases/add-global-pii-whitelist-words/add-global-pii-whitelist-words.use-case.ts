import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { GlobalAnonymizationWhitelistRepository } from 'src/domain/anonymization-settings/application/ports/global-anonymization-whitelist.repository.port';
import {
  EmptyGlobalWhitelistWordError,
  UnexpectedGlobalAnonymizationWhitelistError,
} from 'src/domain/anonymization-settings/application/anonymization-settings.errors';
import { distinctWords } from 'src/domain/anonymization-settings/domain/distinct-words';
import { GlobalAnonymizationWhitelistWord } from 'src/domain/anonymization-settings/domain/global-anonymization-whitelist-word.entity';
import type { AddGlobalPiiWhitelistWordsCommand } from './add-global-pii-whitelist-words.command';
import type { AddGlobalPiiWhitelistWordsResult } from './add-global-pii-whitelist-words.result';

@Injectable()
export class AddGlobalPiiWhitelistWordsUseCase {
  private readonly logger = new Logger(AddGlobalPiiWhitelistWordsUseCase.name);

  constructor(
    private readonly repository: GlobalAnonymizationWhitelistRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedGlobalAnonymizationWhitelistError)
  async execute(
    command: AddGlobalPiiWhitelistWordsCommand,
  ): Promise<AddGlobalPiiWhitelistWordsResult> {
    this.logger.log(
      {
        category: command.category,
        wordCount: command.words.length,
      },
      'Adding global PII whitelist words',
    );

    const words = distinctWords(
      command.words.map(
        (word) =>
          new GlobalAnonymizationWhitelistWord({
            category: command.category,
            word,
            createdByUserId: command.createdByUserId,
          }),
      ),
    );
    if (words.length === 0) {
      throw new EmptyGlobalWhitelistWordError({ category: command.category });
    }

    const added = await this.repository.createMany(words);

    const addedKeys = new Set(added.map((word) => word.key));
    return {
      added,
      duplicates: words
        .filter((word) => !addedKeys.has(word.key))
        .map((word) => word.word),
    };
  }
}
