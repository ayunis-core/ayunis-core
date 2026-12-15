import type { UUID } from 'crypto';
import type { AllowedDomains } from 'src/domain/retrievers/url-retrievers/domain/allowed-domains';
import type { PrivateDestinationPolicy } from 'src/domain/retrievers/url-retrievers/domain/private-destination-policy';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

export class RetrieveUrlCommand {
  constructor(
    public readonly url: string,
    public readonly orgId: UUID,
    public readonly options?: Record<string, unknown>,
    public readonly privateDestinationPolicy: PrivateDestinationPolicy = 'existing',
    /** Absent: any domain. */
    public readonly allowedDomains?: AllowedDomains,
    /** Who waits for the OCR of a fetched PDF. */
    public readonly ocrPriority: OcrPriority = OcrPriority.INTERACTIVE,
  ) {}
}
