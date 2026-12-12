import { randomUUID } from 'crypto';
import { QueryFailedError } from 'typeorm';
import { DuplicateCreditRateNameError } from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { LocalCreditRateRepository } from './local-credit-rate.repository';
import { LocalOrgCreditRateRepository } from './local-org-credit-rate.repository';
import { CreditRateMapper } from './mappers/credit-rate.mapper';
import {
  createCreditRateTestDb,
  type CreditRateTestDb,
} from './testing/credit-rate-db.fixtures';

describe('LocalCreditRateRepository', () => {
  let db: CreditRateTestDb;
  let repository: LocalCreditRateRepository;
  let orgCreditRates: LocalOrgCreditRateRepository;

  beforeAll(async () => {
    db = await createCreditRateTestDb();
    repository = new LocalCreditRateRepository(
      new CreditRateMapper(),
      db.txHost,
    );
    orgCreditRates = new LocalOrgCreditRateRepository(
      new CreditRateMapper(),
      db.txHost,
    );
  }, 30_000);

  afterEach(async () => {
    await db.clear();
  });

  afterAll(async () => {
    await db?.destroy();
  }, 30_000);

  const create = (name: string, creditsPerEuro: number) =>
    repository.create(new CreditRate({ name, creditsPerEuro }));

  const stored = async () =>
    (await repository.findAll()).map(({ creditRate }) => creditRate);

  const createOrg = async () => {
    const id = randomUUID();
    await db.dataSource
      .getRepository(OrgRecord)
      .insert({ id, name: 'Gemeinde' });
    return id;
  };

  it('refuses a second credit rate with a taken name', async () => {
    await create('Standard', 1000);

    await expect(create('Standard', 800)).rejects.toThrow(
      DuplicateCreditRateNameError,
    );
    expect(await repository.findAll()).toHaveLength(1);
  });

  it('refuses renaming a credit rate to a taken name and keeps both unchanged', async () => {
    await create('Standard', 1000);
    const discount = await create('Discount', 800);

    await expect(
      repository.update(discount.id, { name: 'Standard', creditsPerEuro: 1 }),
    ).rejects.toThrow(DuplicateCreditRateNameError);
    expect(
      (await stored()).map(({ name, creditsPerEuro }) => ({
        name,
        creditsPerEuro,
      })),
    ).toEqual([
      { name: 'Discount', creditsPerEuro: 800 },
      { name: 'Standard', creditsPerEuro: 1000 },
    ]);
  });

  it('changes only the given field and returns the stored credit rate', async () => {
    const standard = await create('Standard', 1000);

    const renamed = await repository.update(standard.id, { name: 'Basic' });
    const revalued = await repository.update(standard.id, {
      creditsPerEuro: 1250.5,
    });

    expect(renamed).toMatchObject({ name: 'Basic', creditsPerEuro: 1000 });
    expect(revalued).toMatchObject({ name: 'Basic', creditsPerEuro: 1250.5 });
    expect(await stored()).toEqual([revalued]);
  });

  it('keeps a credit rate unchanged when its own name is saved again', async () => {
    const standard = await create('Standard', 1000);

    const updated = await repository.update(standard.id, {
      name: 'Standard',
    });

    expect(updated).toMatchObject({ name: 'Standard', creditsPerEuro: 1000 });
  });

  it('reports a missing credit rate on update and delete instead of creating or ignoring it', async () => {
    const missingId = randomUUID();

    expect(await repository.update(missingId, { name: 'Standard' })).toBeNull();
    expect(await repository.delete(missingId)).toBe('not-found');
    expect(await repository.findAll()).toEqual([]);
  });

  it('frees the name of a deleted credit rate for a new one', async () => {
    const standard = await create('Standard', 1000);

    expect(await repository.delete(standard.id)).toBe('deleted');
    await create('Standard', 900);

    expect(await stored()).toEqual([
      expect.objectContaining({ name: 'Standard', creditsPerEuro: 900 }),
    ]);
  });

  it.each([0, -5])(
    'stores no credit rate with %s credits per euro',
    async (creditsPerEuro) => {
      await expect(create('Free', creditsPerEuro)).rejects.toThrow(
        QueryFailedError,
      );
      expect(await repository.findAll()).toEqual([]);
    },
  );

  it('lists each credit rate with the number of orgs that have it, unassigned ones with 0', async () => {
    const standard = await create('Standard', 1000);
    const discount = await create('Discount', 800);
    await create('Premium', 1200);
    await orgCreditRates.assign(await createOrg(), standard.id);
    await orgCreditRates.assign(await createOrg(), standard.id);
    await orgCreditRates.assign(await createOrg(), discount.id);

    expect(
      (await repository.findAll()).map(({ creditRate, orgCount }) => [
        creditRate.name,
        orgCount,
      ]),
    ).toEqual([
      ['Discount', 1],
      ['Premium', 0],
      ['Standard', 2],
    ]);
  });

  it('keeps a credit rate an org has and deletes it once the org has none', async () => {
    const standard = await create('Standard', 1000);
    const orgId = await createOrg();
    await orgCreditRates.assign(orgId, standard.id);

    expect(await repository.delete(standard.id)).toBe('assigned');
    expect((await stored()).map(({ id }) => id)).toEqual([standard.id]);

    await orgCreditRates.unassign(orgId);
    expect(await repository.delete(standard.id)).toBe('deleted');
    expect(await repository.findAll()).toEqual([]);
  });
});
