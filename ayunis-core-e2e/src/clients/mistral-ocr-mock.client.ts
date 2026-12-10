import { randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';

// The Mistral contract server the backend reaches via MISTRAL_OCR_SERVER_URL.
const baseUrl = `http://127.0.0.1:${process.env.E2E_MISTRAL_OCR_PORT ?? '3199'}`;

/** Marks a document so the contract server records the OCR models it was read with. */
export function ocrModelMarker(): string {
  return `AYC-2451-${randomUUID()}`;
}

export const ocrMock = {
  async modelsFor(request: APIRequestContext, marker: string): Promise<string[]> {
    const response = await request.get(`${baseUrl}/ocr-models/${marker}`);
    if (!response.ok()) {
      throw new Error(`/ocr-models answered ${response.status()}`);
    }
    return ((await response.json()) as { models: string[] }).models;
  },
};
