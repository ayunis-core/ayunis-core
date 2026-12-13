import { Module } from '@nestjs/common';
import { BcryptHandler } from 'src/iam/hashing/infrastructure/adapters/handlers/bcrypt.handler';

// Import use cases
import { HashTextUseCase } from './application/use-cases/hash-text/hash-text.use-case';
import { CompareHashUseCase } from './application/use-cases/compare-hash/compare-hash.use-case';
import { HashingHandler } from 'src/iam/hashing/application/ports/hashing.handler.port';

@Module({
  providers: [
    {
      provide: HashingHandler,
      useClass: BcryptHandler,
    },
    // Use cases
    HashTextUseCase,
    CompareHashUseCase,
  ],
  exports: [
    HashTextUseCase,
    CompareHashUseCase,
    HashingHandler, // Export handler for seeding
  ],
})
export class HashingModule {}
