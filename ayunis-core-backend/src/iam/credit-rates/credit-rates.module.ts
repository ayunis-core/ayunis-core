import { Module } from '@nestjs/common';
import { CreditRateRepository } from './application/ports/credit-rate.repository';
import { CreateCreditRateUseCase } from './application/use-cases/create-credit-rate/create-credit-rate.use-case';
import { DeleteCreditRateUseCase } from './application/use-cases/delete-credit-rate/delete-credit-rate.use-case';
import { ListCreditRatesUseCase } from './application/use-cases/list-credit-rates/list-credit-rates.use-case';
import { UpdateCreditRateUseCase } from './application/use-cases/update-credit-rate/update-credit-rate.use-case';
import { LocalCreditRateRepository } from './infrastructure/persistence/local/local-credit-rate.repository';
import { CreditRateMapper } from './infrastructure/persistence/local/mappers/credit-rate.mapper';
import { CreditRateDtoMapper } from './presenters/http/mappers/credit-rate-dto.mapper';
import { SuperAdminCreditRatesController } from './presenters/http/super-admin-credit-rates.controller';

@Module({
  controllers: [SuperAdminCreditRatesController],
  providers: [
    { provide: CreditRateRepository, useClass: LocalCreditRateRepository },
    CreditRateMapper,
    CreditRateDtoMapper,
    ListCreditRatesUseCase,
    CreateCreditRateUseCase,
    UpdateCreditRateUseCase,
    DeleteCreditRateUseCase,
  ],
})
export class CreditRatesModule {}
