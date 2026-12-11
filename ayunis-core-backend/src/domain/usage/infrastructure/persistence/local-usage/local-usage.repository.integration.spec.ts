import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import type { DataSource } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { AudioConsumption } from 'src/domain/usage/domain/consumptions/audio-consumption';
import { Usage } from 'src/domain/usage/domain/usage.entity';
import {
  ApiKeyAttribution,
  Attribution,
  UserAttribution,
} from 'src/domain/usage/domain/value-objects/attribution';
import { Charge } from 'src/domain/usage/domain/value-objects/charge';
import { ProviderModel } from 'src/domain/usage/domain/value-objects/provider-model';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { ApiKeyRecord } from 'src/iam/api-keys/infrastructure/repositories/local/schema/api-key.record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/repositories/local/schema/org.record';
import { UserRecord } from 'src/iam/users/infrastructure/repositories/local/schema/user.record';
import type { LocalUsageRepository } from './local-usage.repository';
import {
  createLocalUsageRepository,
  createOrganization,
  createTransactionHost,
  createUsageDataSource,
  dropUsageDataSource,
} from './testing/usage-db.fixtures';

interface StoredRow {
  id: string;
  organizationId: string | null;
  anonymous_organization_id: string | null;
  requestId: string;
  userId: string | null;
  apiKeyId: string | null;
  attribution_type: string;
  audio_seconds: string;
  creditsConsumed: string;
  createdAt: Date;
  updatedAt: Date;
}

describe('LocalUsageRepository', () => {
  let dataSource: DataSource;
  let repository: LocalUsageRepository;
  let orgId: UUID;

  beforeAll(async () => {
    dataSource = await createUsageDataSource();
    repository = createLocalUsageRepository(
      dataSource,
      createTransactionHost(dataSource),
    );
    orgId = await createOrganization(dataSource);
  }, 30_000);

  afterAll(() => dropUsageDataSource(dataSource), 30_000);

  function transcription(
    attribution: Attribution,
    organizationId: UUID = orgId,
    seconds = 90,
  ): Usage {
    return new Usage({
      organizationId,
      attribution,
      category: UsageCategory.DOCUMENT_PROCESSING,
      consumption: new AudioConsumption({
        providerModel: new ProviderModel(
          ModelProvider.MISTRAL,
          'voxtral-mini-latest',
        ),
        seconds,
        eurPerMinute: 0.006,
      }),
      charge: Charge.of((seconds / 60) * 0.006, 1000),
      requestId: randomUUID(),
    });
  }

  async function stored(usage: Usage): Promise<Usage | undefined> {
    const entries = await repository.findByOrganization(usage.organizationId);
    return entries.find((entry) => entry.id === usage.id);
  }

  function rowsOf(
    organizationId: UUID,
    column = 'organizationId',
  ): Promise<StoredRow[]> {
    const { schema } = dataSource.options as PostgresConnectionOptions;
    return dataSource.query(
      `SELECT * FROM "${schema}"."usage" WHERE "${column}" = $1 ORDER BY "audio_seconds"`,
      [organizationId],
    );
  }

  async function createUser(): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(UserRecord).insert({ id });
    return id;
  }

  async function createApiKey(): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(ApiKeyRecord).insert({ id });
    return id;
  }

  it('keeps the id of a user who still exists', async () => {
    const userId = await createUser();
    const usage = transcription(Attribution.user(userId));

    await repository.save(usage);

    expect((await stored(usage))?.attribution).toEqual(
      new UserAttribution(userId),
    );
  });

  it('records usage of a user deleted before it was recorded as that user with no id', async () => {
    const userId = await createUser();
    await dataSource.getRepository(UserRecord).delete({ id: userId });
    const usage = transcription(Attribution.user(userId));

    await repository.save(usage);

    const entry = await stored(usage);
    expect(entry?.attribution).toEqual(new UserAttribution(null));
    expect(entry?.category).toBe(UsageCategory.DOCUMENT_PROCESSING);
    expect(entry?.consumption).toEqual(usage.consumption);
    expect(entry?.charge).toEqual(usage.charge);
  });

  it('records usage of an API key deleted before it was recorded as that key with no id', async () => {
    const apiKeyId = await createApiKey();
    await dataSource.getRepository(ApiKeyRecord).delete({ id: apiKeyId });
    const usage = transcription(Attribution.apiKey(apiKeyId));

    await repository.save(usage);

    const entry = await stored(usage);
    expect(entry?.attribution).toEqual(new ApiKeyAttribution(null));
    expect(entry?.charge).toEqual(usage.charge);
  });

  it('anonymises every entry of an organization under one new id, without its entry, request, user or API key ids', async () => {
    const deletedOrgId = await createOrganization(dataSource);
    const otherOrgId = await createOrganization(dataSource);
    const userId = await createUser();
    const apiKeyId = await createApiKey();
    await repository.save(
      transcription(Attribution.user(userId), deletedOrgId, 60),
    );
    await repository.save(
      transcription(Attribution.apiKey(apiKeyId), deletedOrgId, 120),
    );
    await repository.save(
      transcription(Attribution.user(userId), otherOrgId, 30),
    );
    const before = await rowsOf(deletedOrgId);
    const otherBefore = await rowsOf(otherOrgId);
    expect(before).toHaveLength(2);
    const anonymousOrgId = randomUUID();

    const anonymised = await repository.anonymiseOrganization(
      deletedOrgId,
      anonymousOrgId,
    );

    const after = await rowsOf(anonymousOrgId, 'anonymous_organization_id');
    expect(anonymised).toBe(2);
    expect(await rowsOf(deletedOrgId)).toEqual([]);
    expect(after.map(measures)).toEqual(before.map(measures));
    for (const [index, row] of after.entries()) {
      expect(row.organizationId).toBeNull();
      expect(row.id).not.toBe(before[index].id);
      expect(row.requestId).not.toBe(before[index].requestId);
      expect(row.userId).toBeNull();
      expect(row.apiKeyId).toBeNull();
    }
    expect(new Set(after.map((row) => row.id)).size).toBe(2);
    expect(await rowsOf(otherOrgId)).toEqual(otherBefore);
  });

  it('leaves anonymised entries of deleted organizations out of the credit totals', async () => {
    const remainingOrgId = await createOrganization(dataSource);
    const deletedOrgId = await createOrganization(dataSource);
    await repository.save(
      transcription(Attribution.organization(), remainingOrgId),
    );
    await repository.save(
      transcription(Attribution.organization(), deletedOrgId),
    );
    await repository.anonymiseOrganization(deletedOrgId, randomUUID());
    await dataSource.getRepository(OrgRecord).delete({ id: deletedOrgId });

    const totals = await repository.getCreditTotalsByOrganization(
      new Date(Date.now() - 60_000),
      new Date(Date.now() + 60_000),
    );

    const organizations = totals.map((total) => total.organizationId);
    expect(organizations).toContain(remainingOrgId);
    expect(organizations).not.toContain(null);
  });
});

function measures(row: StoredRow) {
  return {
    attributionType: row.attribution_type,
    audioSeconds: row.audio_seconds,
    creditsConsumed: row.creditsConsumed,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
