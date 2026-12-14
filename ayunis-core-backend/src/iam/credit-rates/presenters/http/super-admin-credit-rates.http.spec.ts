import type { INestApplication, Type } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { Paginated } from 'src/common/pagination';
import { SystemRolesGuard } from 'src/iam/authorization/application/guards/system-roles.guard';
import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { GetOrgCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/get-org-credit-rate/get-org-credit-rate.use-case';
import { GetCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/get-credit-rate/get-credit-rate.use-case';
import { ListCreditRateOrgsUseCase } from 'src/iam/credit-rates/application/use-cases/list-credit-rate-orgs/list-credit-rate-orgs.use-case';
import { ListCreditRatesUseCase } from 'src/iam/credit-rates/application/use-cases/list-credit-rates/list-credit-rates.use-case';
import { SetOrgCreditRateUseCase } from 'src/iam/credit-rates/application/use-cases/set-org-credit-rate/set-org-credit-rate.use-case';
import { CreditRateDtoMapper } from './mappers/credit-rate-dto.mapper';
import { SuperAdminCreditRatesController } from './super-admin-credit-rates.controller';
import { SuperAdminOrgCreditRateController } from './super-admin-org-credit-rate.controller';

const ORG_ID = '22222222-2222-4222-8222-222222222222';
const CREDIT_RATE_ID = '33333333-3333-4333-8333-333333333333';
const creditRate = new CreditRate({ name: 'Standard', creditsPerEuro: 1000 });
const controllers = [
  SuperAdminCreditRatesController,
  SuperAdminOrgCreditRateController,
];
const OTHER_ORG_ID = '66666666-6666-4666-8666-666666666666';
const principals = {
  orgAdmin: {
    id: '11111111-1111-4111-8111-111111111111',
    role: UserRole.ADMIN,
    systemRole: SystemRole.CUSTOMER,
  },
  regularUser: {
    id: '44444444-4444-4444-8444-444444444444',
    role: UserRole.USER,
    systemRole: SystemRole.CUSTOMER,
  },
  superAdmin: {
    id: '55555555-5555-4555-8555-555555555555',
    role: UserRole.ADMIN,
    systemRole: SystemRole.SUPER_ADMIN,
  },
};
type Principal = keyof typeof principals;
// Every row has a body slot: Jest reads a test taking more arguments than
// the row has as one waiting for `done`.
const endpoints: [string, string, unknown][] = [
  ['GET', '/super-admin/credit-rates', undefined],
  ['GET', `/super-admin/credit-rates/${CREDIT_RATE_ID}`, undefined],
  [
    'GET',
    `/super-admin/credit-rates/${CREDIT_RATE_ID}/orgs?limit=25&offset=25`,
    undefined,
  ],
  [
    'POST',
    '/super-admin/credit-rates',
    { name: 'Municipal discount', creditsPerEuro: 800 },
  ],
  [
    'POST',
    '/super-admin/credit-rates',
    { name: 'Default', creditsPerEuro: 1000, isDefault: true },
  ],
  [
    'PATCH',
    `/super-admin/credit-rates/${CREDIT_RATE_ID}`,
    { creditsPerEuro: 900 },
  ],
  ['PATCH', `/super-admin/credit-rates/${CREDIT_RATE_ID}`, { isDefault: true }],
  [
    'PATCH',
    `/super-admin/credit-rates/${CREDIT_RATE_ID}`,
    { isDefault: false },
  ],
  ['DELETE', `/super-admin/credit-rates/${CREDIT_RATE_ID}`, undefined],
  ['GET', `/super-admin/orgs/${OTHER_ORG_ID}/credit-rate`, undefined],
  [
    'PUT',
    `/super-admin/orgs/${OTHER_ORG_ID}/credit-rate`,
    { creditRateId: CREDIT_RATE_ID },
  ],
  ['PUT', `/super-admin/orgs/${ORG_ID}/credit-rate`, { creditRateId: null }],
];
const resultOf = (token: Type<unknown>): unknown => {
  if (token === ListCreditRatesUseCase) return [];
  if (token === GetCreditRateUseCase) return { creditRate, orgCount: 1 };
  if (token === ListCreditRateOrgsUseCase) {
    return new Paginated({
      data: [{ id: OTHER_ORG_ID, name: 'Gemeinde' }],
      limit: 25,
      offset: 25,
      total: 26,
    });
  }
  if (token === GetOrgCreditRateUseCase || token === SetOrgCreditRateUseCase) {
    return { orgId: OTHER_ORG_ID, creditRate };
  }
  return creditRate;
};
const refusedRequests = (['orgAdmin', 'regularUser'] as const).flatMap(
  (principal) =>
    endpoints.map(
      ([method, path, body]) => [principal, method, path, body] as const,
    ),
);

describe('super-admin credit rates HTTP role boundary', () => {
  let app: INestApplication;
  let baseUrl: string;
  const useCaseCalls = jest.fn();

  beforeAll(async () => {
    const useCaseTokens = controllers
      .flatMap(
        (controller) =>
          Reflect.getMetadata(
            'design:paramtypes',
            controller,
          ) as Type<unknown>[],
      )
      .filter((token) => token !== CreditRateDtoMapper);
    const module = await Test.createTestingModule({
      controllers,
      providers: [
        CreditRateDtoMapper,
        ...useCaseTokens.map((provide) => ({
          provide,
          useValue: {
            execute: (...args: unknown[]) => {
              useCaseCalls(...args);
              return Promise.resolve(resultOf(provide));
            },
          },
        })),
        { provide: APP_GUARD, useClass: SystemRolesGuard },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.use((req: Request, _res: unknown, next: () => void) => {
      const principal =
        principals[req.headers['x-test-principal'] as Principal];
      req.user = { ...principal, orgId: ORG_ID };
      next();
    });
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => useCaseCalls.mockClear());

  const call = (
    principal: Principal,
    method: string,
    path: string,
    body?: unknown,
  ) =>
    fetch(`${baseUrl}${path}`, {
      method,
      headers:
        body === undefined
          ? { 'x-test-principal': principal }
          : {
              'content-type': 'application/json',
              'x-test-principal': principal,
            },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  it.each(refusedRequests)(
    'refuses %s on %s %s %j',
    async (principal, method, path, body) => {
      const response = await call(principal, method, path, body);

      expect(response.status).toBe(403);
      expect(useCaseCalls).not.toHaveBeenCalled();
    },
  );

  it.each(endpoints)(
    'lets a super admin through %s %s %j',
    async (method, path, body) => {
      const response = await call('superAdmin', method, path, body);

      expect(response.status).toBeLessThan(300);
      expect(useCaseCalls).toHaveBeenCalledTimes(1);
    },
  );
});
