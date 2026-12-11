import type { APIRequestContext } from '@playwright/test';
import { config } from '../../config';
import type { CreditRateResponseDto } from '../generated/ayunisCoreAPI.schemas';
import { generatedApi } from './generated-api';

export function createCreditRate(
  api: APIRequestContext,
  name: string,
  creditsPerEuro: number,
): Promise<CreditRateResponseDto> {
  return generatedApi.superAdminCreditRatesControllerCreate(
    { name, creditsPerEuro },
    { api },
  );
}

export function listCreditRates(
  api: APIRequestContext,
): Promise<CreditRateResponseDto[]> {
  return generatedApi.superAdminCreditRatesControllerFindAll({ api });
}

export function deleteCreditRate(
  api: APIRequestContext,
  id: string,
): Promise<void> {
  return generatedApi.superAdminCreditRatesControllerDelete(id, { api });
}

// Raw statuses, because the generated client throws on non-2xx.
export async function creditRateEndpointStatuses(
  api: APIRequestContext,
  creditRateId: string,
): Promise<Record<'list' | 'create' | 'update' | 'delete', number>> {
  const base = `${config.apiURL}/api/super-admin/credit-rates`;
  const list = await api.get(base);
  const create = await api.post(base, {
    data: { name: `E2E denied ${creditRateId}`, creditsPerEuro: 1 },
  });
  const update = await api.patch(`${base}/${creditRateId}`, {
    data: { name: `E2E denied ${creditRateId}`, creditsPerEuro: 1 },
  });
  const remove = await api.delete(`${base}/${creditRateId}`);
  return {
    list: list.status(),
    create: create.status(),
    update: update.status(),
    delete: remove.status(),
  };
}
