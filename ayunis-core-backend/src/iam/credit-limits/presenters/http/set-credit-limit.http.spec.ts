import type { INestApplication, Type } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { aUserCreditLimit } from 'src/iam/credit-limits/application/testing/credit-limit.fixtures';
import { MAX_MONTHLY_CREDITS } from 'src/iam/credit-limits/domain/credit-limit.entity';
import { CreditLimitsController } from './credit-limits.controller';
import { CreditLimitDtoMapper } from './mappers/credit-limit-dto.mapper';
import { SuperAdminTeamCreditLimitsController } from './super-admin-team-credit-limits.controller';

const controllers = [
  CreditLimitsController,
  SuperAdminTeamCreditLimitsController,
];
// The shared fixture ids are not RFC 4122 UUIDs, so ParseUUIDPipe would
// answer 400 before the body is validated.
const id = randomUUID();
const writeRoutes = [
  '/credit-limits/default-user',
  `/credit-limits/users/${id}`,
  `/credit-limits/teams/${id}`,
  `/credit-limits/api-keys/${id}`,
  `/super-admin/orgs/${id}/credit-limits/teams/${id}`,
];
// Sent as raw JSON text: JSON.stringify cannot express every one of these.
const unstorableBodies = [
  '{"monthlyCredits":100000000000000}',
  '{"monthlyCredits":9223372036854775808}',
  '{"monthlyCredits":1e19}',
  '{"monthlyCredits":1e308}',
  '{"monthlyCredits":1e999}',
];
const cases = (bodies: string[]) =>
  writeRoutes.flatMap((route) => bodies.map((body) => [route, body]));

describe('credit limit write routes', () => {
  let app: INestApplication;
  let baseUrl: string;
  const execute = jest.fn();

  beforeAll(async () => {
    const useCases = new Set(
      controllers
        .flatMap(
          (controller) =>
            Reflect.getMetadata(
              'design:paramtypes',
              controller,
            ) as Type<unknown>[],
        )
        .filter((token) => token !== CreditLimitDtoMapper),
    );
    const module = await Test.createTestingModule({
      controllers,
      providers: [
        CreditLimitDtoMapper,
        ...[...useCases].map((provide) => ({
          provide,
          useValue: { execute },
        })),
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    execute.mockReset().mockResolvedValue(aUserCreditLimit());
  });

  const put = (route: string, body: string) =>
    fetch(`${baseUrl}${route}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body,
    });

  it.each(cases(unstorableBodies))(
    'rejects PUT %s with %s instead of handing persistence a value the column cannot hold',
    async (route, body) => {
      const response = await put(route, body);

      expect(response.status).toBe(400);
      expect(execute).not.toHaveBeenCalled();
    },
  );

  it.each(
    cases([
      '{"monthlyCredits":0}',
      '{"monthlyCredits":12.5}',
      `{"monthlyCredits":${MAX_MONTHLY_CREDITS}}`,
    ]),
  )('still accepts PUT %s with %s', async (route, body) => {
    const response = await put(route, body);

    expect(response.status).toBe(200);
    expect(execute.mock.calls[0][0]).toMatchObject(JSON.parse(body));
  });
});
