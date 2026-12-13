import { Injectable, Logger } from '@nestjs/common';
import { SplitResult } from 'src/domain/rag/splitters/domain/split-result.entity';
import { SplitterHandlerRegistry } from 'src/domain/rag/splitters/application/services/splitter-handler.registry';
import { SplitTextCommand } from './split-text.command';

@Injectable()
export class SplitTextUseCase {
  private readonly logger = new Logger(SplitTextUseCase.name);

  constructor(private readonly providerRegistry: SplitterHandlerRegistry) {}

  execute(command: SplitTextCommand): SplitResult {
    const handler = this.providerRegistry.getHandler(command.type);

    this.logger.debug(
      { type: command.type },
      'Processing text with splitter provider',
    );

    return handler.processText({
      text: command.text,
      metadata: command.metadata,
    });
  }
}
