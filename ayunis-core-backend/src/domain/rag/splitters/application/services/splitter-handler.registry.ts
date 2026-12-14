import { Injectable, Logger } from '@nestjs/common';
import { SplitterHandler } from 'src/domain/rag/splitters/application/ports/splitter.handler.port';
import { SplitterType } from 'src/domain/rag/splitters/domain/splitter-type.enum';
import {
  NoSplitterProviderAvailableError,
  SplitterProviderNotFoundError,
} from 'src/domain/rag/splitters/application/splitter.errors';

@Injectable()
export class SplitterHandlerRegistry {
  private readonly logger = new Logger(SplitterHandlerRegistry.name);

  private readonly handlers = new Map<SplitterType, SplitterHandler>();

  registerHandler(type: SplitterType, handler: SplitterHandler): void {
    this.handlers.set(type, handler);
  }

  getHandler(type: SplitterType): SplitterHandler {
    this.logger.debug({ type }, 'getHandler');
    const handler = this.handlers.get(type);

    if (!handler) {
      throw new SplitterProviderNotFoundError(type);
    }

    if (!handler.isAvailable()) {
      throw new NoSplitterProviderAvailableError(type);
    }

    return handler;
  }

  getAvailableTypes(): SplitterType[] {
    this.logger.debug('getAvailableTypes');
    return Array.from(this.handlers.entries())
      .filter(([, handler]) => handler.isAvailable())
      .map(([type]) => type);
  }
}
