import type { APIRequestContext } from '@playwright/test';
import { config } from '../../config';
import type {
  CreditRateOverviewResponseDto,
  CreditRateResponseDto,
  OrgCreditRateResponseDto,
} from '../generated/ayunisCoreAPI.schemas';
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
): Promise<CreditRateOverviewResponseDto[]> {
  return generatedApi.superAdminCreditRatesControllerFindAll({ api });
}

export function deleteCreditRate(
  api: APIRequestContext,
  id: string,
): Promise<void> {
  return generatedApi.superAdminCreditRatesControllerDelete(id, { api });
}

export function getOrgCreditRate(
  api: APIRequestContext,
  orgId: string,
): Promise<OrgCreditRateResponseDto> {
  return generatedApi.superAdminOrgCreditRateControllerGet(orgId, { api });
}

export function setOrgCreditRate(
  api: APIRequestContext,
  orgId: string,
  creditRateId: string | null,
): Promise<OrgCreditRateResponseDto> {
  return generatedApi.superAdminOrgCreditRateControllerSet(
    orgId,
    { creditRateId },
    { api },
  );
}

// Raw statuses, because the generated client throws on non-2xx.
export async function creditRateEndpointStatuses(
  api: APIRequestContext,
  creditRateId: string,
  orgId: string,
): Promise<
  Record<
    | 'list'
    | 'get'
    | 'listOrgs'
    | 'create'
    | 'update'
    | 'delete'
    | 'getOrg'
    | 'setOrg'
    | 'unsetOrg',
    number
  >
> {
  const base = `${config.apiURL}/api/super-admin/credit-rates`;
  const orgCreditRate = `${config.apiURL}/api/super-admin/orgs/${orgId}/credit-rate`;
  const list = await api.get(base);
  const get = await api.get(`${base}/${creditRateId}`);
  const listOrgs = await api.get(`${base}/${creditRateId}/orgs`);
  const create = await api.post(base, {
    data: { name: `E2E denied ${creditRateId}`, creditsPerEuro: 1 },
  });
  const update = await api.patch(`${base}/${creditRateId}`, {
    data: { name: `E2E denied ${creditRateId}`, creditsPerEuro: 1 },
  });
  const remove = await api.delete(`${base}/${creditRateId}`);
  const getOrg = await api.get(orgCreditRate);
  const setOrg = await api.put(orgCreditRate, { data: { creditRateId } });
  const unsetOrg = await api.put(orgCreditRate, {
    data: { creditRateId: null },
  });
  return {
    list: list.status(),
    get: get.status(),
    listOrgs: listOrgs.status(),
    create: create.status(),
    update: update.status(),
    delete: remove.status(),
    getOrg: getOrg.status(),
    setOrg: setOrg.status(),
    unsetOrg: unsetOrg.status(),
  };
}
