import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import type { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import type { RenewalCycle } from 'src/iam/subscriptions/domain/value-objects/renewal-cycle.enum';
import type { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import type { ModelMode } from 'src/domain/models/domain/value-objects/model-mode.enum';
import type { ModelTier } from 'src/domain/models/domain/value-objects/model-tier.enum';

export type ModelKey =
  | 'languageModel'
  | 'anthropicLanguageModel'
  | 'azureLanguageModel'
  | 'openaiLanguageModel'
  | 'mistralLanguageModel'
  | 'geminiLanguageModel'
  | 'embeddingModel'
  | 'imageGenerationModel';

export type LanguageModelKey = Exclude<
  ModelKey,
  'embeddingModel' | 'imageGenerationModel'
>;

export interface LanguageModelFixture {
  name: string;
  displayName: string;
  provider: ModelProvider;
  canStream: boolean;
  isReasoning: boolean;
  isArchived: boolean;
  canUseTools: boolean;
  canVision: boolean;
  contextWindowSize: number;
  inputTokenCost: number;
  outputTokenCost: number;
  tier?: ModelTier;
}

export interface EmbeddingModelFixture {
  name: string;
  displayName: string;
  provider: ModelProvider;
  dimensions: EmbeddingDimensions;
}

export interface ImageGenerationModelFixture {
  name: string;
  displayName: string;
  provider: ModelProvider;
  inputTokenCost: number;
  outputTokenCost: number;
}

export interface BillingInfoFixture {
  companyName: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  country: string;
}

export type SubscriptionFixture =
  | {
      type: 'seat';
      noOfSeats: number;
      pricePerSeat: number;
      renewalCycle: RenewalCycle;
      billingInfo: BillingInfoFixture;
    }
  | {
      type: 'usage';
      monthlyCredits: number;
      billingInfo: BillingInfoFixture;
    };

export interface AdminFixture {
  email: string;
  password: string;
  name: string;
  role: UserRole;
  systemRole: SystemRole;
  emailVerified: boolean;
  hasAcceptedMarketing: boolean;
}

export interface MemberFixture {
  email: string;
  name: string;
  consumedCredits: number;
  creditLimit?: number;
}

/**
 * Offsets are relative to seed time rather than absolute dates, so a fixture
 * seeded once keeps hitting the same completion state months later.
 */
export interface AcademyCompletionFixture {
  email: string;
  completedDaysAgo: number;
  /** What the offset is meant to exercise — shown in the seed log. */
  expectedState: string;
}

export interface SeedDocumentFixture {
  name: string;
  text: string;
}

export interface SkillFixture {
  name: string;
  shortDescription: string;
  instructions: string;
}

export interface KnowledgeBaseFixture {
  name: string;
  description: string;
  documents: readonly SeedDocumentFixture[];
}

/**
 * A workspace ("Projekt") owned by the org's admin user. The icon is a key
 * from the frontend catalogue (`shared/lib/workspace-appearance.ts`); the
 * colour is either a palette key from that catalogue or a `#rrggbb` literal.
 */
export interface WorkspaceFixture {
  name: string;
  description?: string;
  instruction?: string;
  icon: string;
  color: string;
  skillNames?: readonly string[];
  knowledgeBaseNames?: readonly string[];
  /**
   * Pinned workspaces get a favorites row for the org admin; their sidebar
   * order follows the fixture order of the pinned entries.
   */
  pinned: boolean;
}

export interface OrgFixture {
  key: string;
  name: string;
  admin: AdminFixture;
  subscription: SubscriptionFixture;
  members: readonly MemberFixture[];
  teams: readonly string[];
  memberships: Readonly<Record<string, readonly string[]>>;
  teamLimits?: Readonly<Record<string, number>>;
  /** Whether the org holds the academy add-on. Without it the academy is invisible. */
  academyAddon?: boolean;
  academyCompletions?: readonly AcademyCompletionFixture[];
  skills?: readonly SkillFixture[];
  knowledgeBases?: readonly KnowledgeBaseFixture[];
  workspaces?: readonly WorkspaceFixture[];
  /** Replaces the fixture-wide `permittedModels` for this org. */
  permittedModels?: readonly PermittedModelFixture[];
  /**
   * Teams listed here are created with model override enabled and granted
   * exactly these models. Embedding models cannot be granted to a team.
   */
  teamModelGrants?: Readonly<
    Record<string, readonly Exclude<ModelKey, 'embeddingModel'>[]>
  >;
}

export interface CourseModuleFixture {
  title: string;
  description: string;
  loomUrl: string;
  position: number;
}

export interface AcademyChapterFixture {
  title: string;
  description: string;
  position: number;
  modules: readonly CourseModuleFixture[];
}

export interface PermittedModelFixture {
  modelKey: ModelKey;
  isDefault: boolean;
  anonymousOnly: boolean;
}

/** A small council record of a body, searchable without a reachable RIS. */
export interface OparlCouncilFixture {
  committee: string;
  member: { givenName: string; familyName: string; role: string };
  paper: {
    reference: string;
    name: string;
    paperType: string;
    date: string;
    /** The text of its main file, one entry per page. */
    filePages: readonly string[];
  };
  meeting: {
    name: string;
    start: string;
    agendaItem: { number: string; result: string };
  };
}

export interface OparlBodyFixture {
  oparlId: string;
  name: string;
  shortName: string;
  council: OparlCouncilFixture;
}

/** A catalog entry without a reachable RIS: its bodies can be linked, it is never synced. */
export interface OparlSystemFixture {
  url: string;
  name: string;
  vendor: string;
  bodies: readonly OparlBodyFixture[];
}

export interface SeedFixture {
  languageModel: LanguageModelFixture;
  anthropicLanguageModel: LanguageModelFixture;
  azureLanguageModel: LanguageModelFixture;
  openaiLanguageModel: LanguageModelFixture;
  mistralLanguageModel: LanguageModelFixture;
  geminiLanguageModel: LanguageModelFixture;
  embeddingModel: EmbeddingModelFixture;
  imageGenerationModel: ImageGenerationModelFixture;
  platformConfig: { creditsPerEuro: number };
  orgs: readonly OrgFixture[];
  permittedModels: readonly PermittedModelFixture[];
  /** Seeded only while a mode has no entries; the lists are platform-wide. */
  modelModes: Readonly<Record<ModelMode, readonly LanguageModelKey[]>>;
  academyChapters: readonly AcademyChapterFixture[];
  oparlSystems: readonly OparlSystemFixture[];
}
