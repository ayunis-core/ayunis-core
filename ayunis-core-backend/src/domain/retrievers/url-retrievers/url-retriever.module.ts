import { UrlDestinationGuardService } from 'src/domain/retrievers/url-retrievers/infrastructure/adapters/cheerio/url-destination-guard.service';
import { PdfExtractionCachePort } from './application/ports/pdf-extraction-cache.port';
import { RequestPdfExtractionCacheService } from 'src/domain/retrievers/url-retrievers/infrastructure/adapters/cache/request-pdf-extraction-cache.service';
import { UrlRetrievalCachePort } from './application/ports/url-retrieval-cache.port';
import { RequestUrlRetrievalCacheService } from 'src/domain/retrievers/url-retrievers/infrastructure/adapters/cache/request-url-retrieval-cache.service';
import { Module } from '@nestjs/common';
import { CheerioUrlRetrieverHandler } from 'src/domain/retrievers/url-retrievers/infrastructure/adapters/cheerio/cheerio.url-retriever';
import { UrlRetrieverHandler } from 'src/domain/retrievers/url-retrievers/application/ports/url-retriever.handler.port';
import { RetrieveUrlUseCase } from './application/use-cases/retrieve-url/retrieve-url.use-case';
import { CrawlUrlUseCase } from './application/use-cases/crawl-url/crawl-url.use-case';
import { GetPdfVersionUseCase } from './application/use-cases/get-pdf-version/get-pdf-version.use-case';
import { DownloadPdfUseCase } from './application/use-cases/download-pdf/download-pdf.use-case';
import { CrawlDomainGrantsModule } from 'src/domain/crawl-domain-grants/crawl-domain-grants.module';
import { FileRetrieverModule } from 'src/domain/retrievers/file-retrievers/file-retriever.module';

@Module({
  imports: [CrawlDomainGrantsModule, FileRetrieverModule],
  providers: [
    UrlDestinationGuardService,
    {
      provide: UrlRetrieverHandler,
      useClass: CheerioUrlRetrieverHandler,
    },
    {
      provide: PdfExtractionCachePort,
      useClass: RequestPdfExtractionCacheService,
    },
    {
      provide: UrlRetrievalCachePort,
      useClass: RequestUrlRetrievalCacheService,
    },
    RetrieveUrlUseCase,
    CrawlUrlUseCase,
    GetPdfVersionUseCase,
    DownloadPdfUseCase,
    CheerioUrlRetrieverHandler,
  ],
  exports: [RetrieveUrlUseCase, CrawlUrlUseCase, DownloadPdfUseCase],
})
export class UrlRetrieverModule {}
