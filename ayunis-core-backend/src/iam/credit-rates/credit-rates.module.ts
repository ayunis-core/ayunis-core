import { Module } from '@nestjs/common';
import { PlatformConfigModule } from 'src/iam/platform-config/platform-config.module';
import { CreditRateRepository } from 'src/iam/credit-rates/application/ports/credit-rate.repository.port';
import { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import { AssignDefaultCreditRateUseCase } from './application/use-cases/assign-default-credit-rate/assign-default-credit-rate.use-case';
import { CreateCreditRateUseCase } from './application/use-cases/create-credit-rate/create-credit-rate.use-case';
import { DeleteCreditRateUseCase } from './application/use-cases/delete-credit-rate/delete-credit-rate.use-case';
import { GetCreditRateUseCase } from './application/use-cases/get-credit-rate/get-credit-rate.use-case';
import { GetOrgCreditRateUseCase } from './application/use-cases/get-org-credit-rate/get-org-credit-rate.use-case';
import { GetOrgCreditsPerEuroUseCase } from './application/use-cases/get-org-credits-per-euro/get-org-credits-per-euro.use-case';
import { ListCreditRateOrgsUseCase } from './application/use-cases/list-credit-rate-orgs/list-credit-rate-orgs.use-case';
import { ListCreditRatesUseCase } from './application/use-cases/list-credit-rates/list-credit-rates.use-case';
import { SetOrgCreditRateUseCase } from './application/use-cases/set-org-credit-rate/set-org-credit-rate.use-case';
import { UpdateCreditRateUseCase } from './application/use-cases/update-credit-rate/update-credit-rate.use-case';
import { LocalCreditRateRepository } from './infrastructure/persistence/local/local-credit-rate.repository';
import { LocalOrgCreditRateRepository } from './infrastructure/persistence/local/local-org-credit-rate.repository';
import { CreditRateMapper } from './infrastructure/persistence/local/mappers/credit-rate.mapper';
import { CreditRateDtoMapper } from './presenters/http/mappers/credit-rate-dto.mapper';
import { SuperAdminCreditRatesController } from './presenters/http/super-admin-credit-rates.controller';
import { SuperAdminOrgCreditRateController } from './presenters/http/super-admin-org-credit-rate.controller';

@Module({
  imports: [PlatformConfigModule],
  controllers: [
    SuperAdminCreditRatesController,
    SuperAdminOrgCreditRateController,
  ],
  providers: [
    { provide: CreditRateRepository, useClass: LocalCreditRateRepository },
    {
      provide: OrgCreditRateRepository,
      useClass: LocalOrgCreditRateRepository,
    },
    CreditRateMapper,
    CreditRateDtoMapper,
    ListCreditRatesUseCase,
    GetCreditRateUseCase,
    ListCreditRateOrgsUseCase,
    CreateCreditRateUseCase,
    UpdateCreditRateUseCase,
    DeleteCreditRateUseCase,
    GetOrgCreditRateUseCase,
    SetOrgCreditRateUseCase,
    GetOrgCreditsPerEuroUseCase,
    AssignDefaultCreditRateUseCase,
  ],
  exports: [GetOrgCreditsPerEuroUseCase, AssignDefaultCreditRateUseCase],
})
export class CreditRatesModule {}
