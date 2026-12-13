import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BraveInternetSearchHandler } from 'src/domain/retrievers/internet-search-retrievers/infrastructure/adapters/handlers/brave-internet-search.handler';
import { StaanInternetSearchHandler } from 'src/domain/retrievers/internet-search-retrievers/infrastructure/adapters/handlers/staan-internet-search.handler';
import { SearchWebUseCase } from './application/use-cases/search-web/search-web.use-case';
import { InternetSearchHandler } from 'src/domain/retrievers/internet-search-retrievers/application/ports/internet-search.handler.port';

@Module({
  providers: [
    BraveInternetSearchHandler,
    StaanInternetSearchHandler,
    {
      // Provider selected by the INTERNET_SEARCH_PROVIDER env var (default brave).
      provide: InternetSearchHandler,
      inject: [
        ConfigService,
        BraveInternetSearchHandler,
        StaanInternetSearchHandler,
      ],
      useFactory: (
        configService: ConfigService,
        brave: BraveInternetSearchHandler,
        staan: StaanInternetSearchHandler,
      ): InternetSearchHandler =>
        configService.get<string>('internetSearch.provider') === 'staan'
          ? staan
          : brave,
    },
    SearchWebUseCase,
  ],
  exports: [SearchWebUseCase],
})
export class InternetSearchRetrieverModule {}
