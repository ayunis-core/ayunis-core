import { registerAs } from '@nestjs/config';

export const OCR_PROVIDERS = ['mistral', 'ayunis'] as const;
export type OcrProvider = (typeof OCR_PROVIDERS)[number];

export interface RetrievalConfig {
  ocrProvider: OcrProvider;
  mistral: {
    apiKey: string | undefined;
    serverUrl: string | undefined;
  };
  processingMaxPdfPages: number;
  ocrBatchPages?: number;
  ocrBatchBytes?: number;
  ocrConcurrency?: number;
  ocrImageText: boolean;
}

export default registerAs('retrieval', (): RetrievalConfig => ({
  ocrProvider: process.env.OCR_PROVIDER === 'ayunis' ? 'ayunis' : 'mistral',
  ocrBatchPages: Number(process.env.OCR_BATCH_MAX_PAGES || 20),
  ocrBatchBytes: Number(process.env.OCR_BATCH_MAX_BYTES || 10 * 1024 * 1024),
  ocrConcurrency: Number(process.env.OCR_MAX_CONCURRENCY || 4),
  ocrImageText: process.env.OCR_IMAGE_TEXT_ENABLED !== 'false',
  mistral: {
    apiKey: process.env.MISTRAL_API_KEY,
    serverUrl: process.env.MISTRAL_OCR_SERVER_URL,
  },
  // Mistral OCR rejects documents above 1000 pages — enforce the cap
  // before OCR so oversized documents fail fast with a clear error.
  processingMaxPdfPages: parseInt(
    process.env.PROCESSING_MAX_PDF_PAGES || '1000',
    10,
  ),
}));
