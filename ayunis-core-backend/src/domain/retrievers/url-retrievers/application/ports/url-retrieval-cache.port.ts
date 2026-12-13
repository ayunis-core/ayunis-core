import type { UUID } from 'crypto';
import type { PrivateDestinationPolicy } from 'src/domain/retrievers/url-retrievers/domain/private-destination-policy';
import type { UrlRetrieverResult } from 'src/domain/retrievers/url-retrievers/domain/url-retriever-result.entity';

export interface UrlRetrievalCacheKey {
  orgId: UUID;
  url: string;
  privateDestinationPolicy: PrivateDestinationPolicy;
}

export abstract class UrlRetrievalCachePort {
  abstract getOrLoad(
    key: UrlRetrievalCacheKey,
    load: () => Promise<UrlRetrieverResult>,
  ): Promise<UrlRetrieverResult>;
}
