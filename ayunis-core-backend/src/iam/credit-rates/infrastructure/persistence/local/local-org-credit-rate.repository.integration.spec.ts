import { randomUUID, type UUID } from 'crypto';
import {
  CreditRateNotFoundError,
  CreditRateOrgNotFoundError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { LocalCreditRateRepository } from './local-credit-rate.repository';
import { LocalOrgCreditRateRepository } from './local-org-credit-rate.repository';
import { CreditRateMapper } from './mappers/credit-rate.mapper';
import { CreditRateRecord } from './schema/credit-rate.record';
import {
  createCreditRateTestDb,
  type CreditRateTestDb,
} from './testing/credit-rate-db.fixtures';

describe('LocalOrgCreditRateRepository', () => {
  let db: CreditRateTestDb;
  let repository: LocalOrgCreditRateRepository;
  let creditRates: LocalCreditRateRepository;

  beforeAll(async () => {
    db = await createCreditRateTestDb();
    repository = new LocalOrgCreditRateRepository(
      new CreditRateMapper(),
      db.txHost,
    );
    creditRates = new LocalCreditRateRepository(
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

  const createOrg = async (name = 'Gemeinde'): Promise<UUID> => {
    const id = randomUUID();
    await db.dataSource.getRepository(OrgRecord).insert({ id, name });
    return id;
  };

  const createCreditRate = (
    name: string,
    creditsPerEuro: number,
    isDefault = false,
  ) => creditRates.create(new CreditRate({ name, creditsPerEuro, isDefault }));

  const creditRateIdOf = async (orgId: UUID) =>
    (await repository.findByOrgId(orgId))?.creditRate?.id ?? null;

  it('reports an org without a credit rate as "None" and an unknown org as missing', async () => {
    const orgId = await createOrg();

    expect(await repository.findByOrgId(orgId)).toEqual({
      orgId,
      creditRate: null,
    });
    expect(await repository.findCreditsPerEuroByOrgId(orgId)).toBeNull();
    expect(await repository.findByOrgId(randomUUID())).toBeNull();
  });

  it('replaces the credit rate of an org on reassignment, so the org has one at most', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    const discount = await createCreditRate('Discount', 800.5);

    await repository.assign(orgId, standard.id);
    await repository.assign(orgId, discount.id);

    expect(await repository.findByOrgId(orgId)).toEqual({
      orgId,
      creditRate: expect.objectContaining({
        id: discount.id,
        creditsPerEuro: 800.5,
      }) as CreditRate,
    });
    expect(await repository.findCreditsPerEuroByOrgId(orgId)).toBe(800.5);
    expect(await repository.countOrgsByCreditRateId(standard.id)).toBe(0);
    expect(await repository.countOrgsByCreditRateId(discount.id)).toBe(1);
  });

  it('reads the current value of the credit rate after it changes', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    await repository.assign(orgId, standard.id);

    await creditRates.update(standard.id, { creditsPerEuro: 1100 });

    expect(await repository.findCreditsPerEuroByOrgId(orgId)).toBe(1100);
  });

  it('refuses an unknown org or credit rate and assigns nothing', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    const missingId = randomUUID();

    await expect(repository.assign(missingId, standard.id)).rejects.toThrow(
      CreditRateOrgNotFoundError,
    );
    await expect(repository.assign(orgId, missingId)).rejects.toThrow(
      CreditRateNotFoundError,
    );
    expect(await repository.countOrgsByCreditRateId(standard.id)).toBe(0);
    expect(await repository.findByOrgId(orgId)).toEqual({
      orgId,
      creditRate: null,
    });
  });

  it('sets an org back to "None", also when it had none, and reports an unknown org', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    await repository.assign(orgId, standard.id);

    expect(await repository.unassign(orgId)).toBe(true);
    expect(await repository.findCreditsPerEuroByOrgId(orgId)).toBeNull();
    expect(await repository.unassign(orgId)).toBe(true);
    expect(await repository.unassign(randomUUID())).toBe(false);
  });

  it('removes the assignment with the org and keeps the credit rate', async () => {
    const orgId = await createOrg();
    const standard = await createCreditRate('Standard', 1000);
    await repository.assign(orgId, standard.id);

    await db.dataSource.getRepository(OrgRecord).delete({ id: orgId });

    expect(await repository.countOrgsByCreditRateId(standard.id)).toBe(0);
    expect(
      (await creditRates.findAll()).map(({ creditRate }) => creditRate.id),
    ).toEqual([standard.id]);
  });

  it('gives a new org the default credit rate, and none without a default', async () => {
    const withoutDefault = await createOrg();
    expect(await repository.assignDefault(withoutDefault)).toBeNull();
    expect(await creditRateIdOf(withoutDefault)).toBeNull();

    const standard = await createCreditRate('Standard', 1000, true);
    const withDefault = await createOrg();
    expect(await repository.assignDefault(withDefault)).toBe(standard.id);
    expect(await creditRateIdOf(withDefault)).toBe(standard.id);
    expect(await creditRateIdOf(withoutDefault)).toBeNull();
  });

  it('keeps the credit rates of existing orgs when the default changes or is removed', async () => {
    const standard = await createCreditRate('Standard', 1000, true);
    const first = await createOrg();
    await repository.assignDefault(first);
    const discount = await createCreditRate('Discount', 800, true);
    const second = await createOrg();
    await repository.assignDefault(second);

    await creditRates.update(discount.id, { isDefault: false });
    const third = await createOrg();
    await repository.assignDefault(third);

    expect(await creditRateIdOf(first)).toBe(standard.id);
    expect(await creditRateIdOf(second)).toBe(discount.id);
    expect(await creditRateIdOf(third)).toBeNull();
  });

  it('gives a new org no credit rate, without failing, when the default is deleted concurrently', async () => {
    const standard = await createCreditRate('Standard', 1000, true);
    const orgId = await createOrg();
    const deleter = db.dataSource.createQueryRunner();
    await deleter.connect();
    try {
      await deleter.startTransaction();
      await deleter.manager.delete(CreditRateRecord, { id: standard.id });

      const assigned = repository.assignDefault(orgId);
      await new Promise((resolve) => setTimeout(resolve, 200));
      await deleter.commitTransaction();

      expect(await assigned).toBeNull();
      expect(await creditRateIdOf(orgId)).toBeNull();
    } finally {
      await deleter.release();
    }
  });

  it('lists only the orgs that have the credit rate, by name, a page at a time', async () => {
    const standard = await createCreditRate('Standard', 1000);
    const discount = await createCreditRate('Discount', 800);
    for (const name of ['Musterstadt', 'Altdorf', 'Neustadt']) {
      await repository.assign(await createOrg(name), standard.id);
    }
    await repository.assign(await createOrg('Beispielheim'), discount.id);
    await createOrg('Ohnerate');

    const firstPage = await repository.findOrgsByCreditRateId(standard.id, {
      limit: 2,
      offset: 0,
    });
    const secondPage = await repository.findOrgsByCreditRateId(standard.id, {
      limit: 2,
      offset: 2,
    });

    expect(firstPage?.data.map(({ name }) => name)).toEqual([
      'Altdorf',
      'Musterstadt',
    ]);
    expect(firstPage?.total).toBe(3);
    expect(secondPage?.data.map(({ name }) => name)).toEqual(['Neustadt']);
    expect(secondPage?.total).toBe(3);
  });

  it('lists no orgs for a credit rate no org has, and reports an unknown credit rate as missing', async () => {
    const standard = await createCreditRate('Standard', 1000);
    await createOrg();

    expect(
      await repository.findOrgsByCreditRateId(standard.id, {
        limit: 50,
        offset: 0,
      }),
    ).toEqual(expect.objectContaining({ data: [], total: 0 }));
    expect(
      await repository.findOrgsByCreditRateId(randomUUID(), {
        limit: 50,
        offset: 0,
      }),
    ).toBeNull();
  });
});
