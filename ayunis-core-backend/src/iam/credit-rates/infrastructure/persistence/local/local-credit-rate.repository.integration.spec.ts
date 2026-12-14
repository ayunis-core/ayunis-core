import { randomUUID } from 'crypto';
import { Propagation } from '@nestjs-cls/transactional';
import { QueryFailedError } from 'typeorm';
import {
  CreditRateDefaultConflictError,
  CreditRateNotFoundError,
  DuplicateCreditRateNameError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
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

  const create = (name: string, creditsPerEuro: number, isDefault = false) =>
    repository.create(new CreditRate({ name, creditsPerEuro, isDefault }));

  const stored = async () =>
    (await repository.findAll()).map(({ creditRate }) => creditRate);

  const defaults = async () =>
    (await stored())
      .filter(({ isDefault }) => isDefault)
      .map(({ name }) => name);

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

    await expect(
      repository.update(missingId, { name: 'Standard' }),
    ).rejects.toThrow(CreditRateNotFoundError);
    expect(await repository.delete(missingId)).toBe('not-found');
    expect(await repository.findAll()).toEqual([]);
  });

  it('moves the default mark to a credit rate marked on create or update, so one is the default at most', async () => {
    await create('Standard', 1000, true);
    expect(await defaults()).toEqual(['Standard']);

    const discount = await create('Discount', 800, true);
    expect(await defaults()).toEqual(['Discount']);

    const premium = await create('Premium', 1200);
    const marked = await repository.update(premium.id, { isDefault: true });
    expect(marked).toMatchObject({ name: 'Premium', isDefault: true });
    expect(await defaults()).toEqual(['Premium']);

    await repository.update(discount.id, { isDefault: false });
    expect(await defaults()).toEqual(['Premium']);
  });

  it('keeps the default when it is updated without the mark or marked again', async () => {
    const standard = await create('Standard', 1000, true);

    await repository.update(standard.id, { name: 'Basic', creditsPerEuro: 1 });
    await repository.update(standard.id, { isDefault: true });

    expect(await defaults()).toEqual(['Basic']);
  });

  it('leaves no default when the mark is removed or the default is deleted', async () => {
    const standard = await create('Standard', 1000, true);

    await repository.update(standard.id, { isDefault: false });
    expect(await defaults()).toEqual([]);

    await repository.update(standard.id, { isDefault: true });
    expect(await repository.delete(standard.id)).toBe('deleted');
    await create('Discount', 800);
    expect(await defaults()).toEqual([]);
  });

  it('keeps the previous default when marking a new one fails', async () => {
    await create('Standard', 1000, true);
    const discount = await create('Discount', 800);

    await expect(
      repository.update(randomUUID(), { isDefault: true }),
    ).rejects.toThrow(CreditRateNotFoundError);
    await expect(create('Discount', 900, true)).rejects.toThrow(
      DuplicateCreditRateNameError,
    );
    await expect(
      repository.update(discount.id, { name: 'Standard', isDefault: true }),
    ).rejects.toThrow(DuplicateCreditRateNameError);

    expect(await defaults()).toEqual(['Standard']);
  });

  it('refuses a default marked while another one is being marked, instead of keeping two', async () => {
    const standard = await create('Standard', 1000);
    const discount = await create('Discount', 800);
    let markDiscount: Promise<unknown> | undefined;

    await db.txHost.withTransaction(async () => {
      await repository.update(standard.id, { isDefault: true });
      // Outside the transaction: waits on the uncommitted default until it
      // commits.
      markDiscount = db.txHost.withTransaction(Propagation.RequiresNew, () =>
        repository.update(discount.id, { isDefault: true }),
      );
      markDiscount.catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 200));
    });

    await expect(markDiscount).rejects.toThrow(CreditRateDefaultConflictError);
    expect(await defaults()).toEqual(['Standard']);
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

  it('reads one credit rate by id with the number of orgs that have it', async () => {
    await create('Discount', 800);
    const standard = await create('Standard', 1000);
    await orgCreditRates.assign(await createOrg(), standard.id);

    expect(await repository.findById(standard.id)).toEqual({
      creditRate: expect.objectContaining({
        id: standard.id,
        name: 'Standard',
      }),
      orgCount: 1,
    });
    expect(await repository.findById(randomUUID())).toBeNull();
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
