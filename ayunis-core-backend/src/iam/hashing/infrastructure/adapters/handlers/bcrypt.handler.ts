import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { HashingHandler } from 'src/iam/hashing/application/ports/hashing.handler.port';
import {
  HashingFailedError,
  ComparisonFailedError,
  InvalidHashFormatError,
} from 'src/iam/hashing/application/hashing.errors';

@Injectable()
export class BcryptHandler implements HashingHandler {
  private readonly logger = new Logger(BcryptHandler.name);

  private readonly saltRounds: number;

  constructor(private readonly configService: ConfigService) {
    this.saltRounds = this.configService.get<number>(
      'auth.local.passwordHashRounds',
      10,
    );
    this.logger.log({ saltRounds: this.saltRounds }, 'constructor');
  }

  async hash(plainText: string): Promise<string> {
    this.logger.log('hash');

    if (!plainText) {
      this.logger.warn('Attempted to hash empty string');
      throw new InvalidHashFormatError('Cannot hash empty string');
    }

    try {
      this.logger.debug(
        {
          saltRounds: this.saltRounds,
        },
        'Hashing using bcrypt',
      );
      return await bcrypt.hash(plainText, this.saltRounds);
    } catch (error) {
      this.logger.error(
        {
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Bcrypt hashing failed',
      );
      throw new HashingFailedError(
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }

  async compare(plainText: string, hash: string): Promise<boolean> {
    this.logger.log('compare');

    if (!hash) {
      this.logger.warn('Attempted to compare with empty hash');
      throw new InvalidHashFormatError('Cannot compare with empty hash');
    }

    try {
      this.logger.debug('Comparing using bcrypt');
      return await bcrypt.compare(plainText, hash);
    } catch (error) {
      this.logger.error(
        {
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Bcrypt comparison failed',
      );
      throw new ComparisonFailedError(
        error instanceof Error ? error.message : 'Unknown error',
      );
    }
  }
}
