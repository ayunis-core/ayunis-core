import { UserRole } from 'src/iam/users/domain/value-objects/role.object';
import { SystemRole } from 'src/iam/users/domain/value-objects/system-role.enum';
import { RenewalCycle } from 'src/iam/subscriptions/domain/value-objects/renewal-cycle.enum';
import type { OrgFixture } from './minimal-fixture.types';

// Every language-model grant is anonymous-only (AYC-1776 shipped unnoticed
// without such an org). It grants the models of the fixture's Auto and Max
// lists, so both modes resolve only with anonymous mode on.
export const ANONYMOUS_ORG = {
  key: 'anonymous',
  name: 'Anonymous Org',
  admin: {
    email: 'admin@anonymous.local',
    password: 'admin',
    name: 'Anonymous Admin',
    role: UserRole.ADMIN,
    systemRole: SystemRole.CUSTOMER,
    emailVerified: true,
    hasAcceptedMarketing: false,
  },
  subscription: {
    type: 'seat',
    noOfSeats: 5,
    pricePerSeat: 10,
    renewalCycle: RenewalCycle.MONTHLY,
    billingInfo: {
      companyName: 'Anonymous Company',
      street: 'Privacy Road',
      houseNumber: '7',
      postalCode: '10115',
      city: 'Anonymous City',
      country: 'Germany',
    },
  },
  members: [],
  teams: [],
  memberships: {},
  permittedModels: [
    { modelKey: 'languageModel', isDefault: true, anonymousOnly: true },
    { modelKey: 'geminiLanguageModel', isDefault: false, anonymousOnly: true },
    {
      modelKey: 'mistralLanguageModel',
      isDefault: false,
      anonymousOnly: true,
    },
    { modelKey: 'embeddingModel', isDefault: true, anonymousOnly: false },
  ],
} as const satisfies OrgFixture;

// Tina's team overrides the org's models with a disjoint set; Olaf's team
// does not, so he and the admin (in no team) get the org's models.
export const TEAM_OVERRIDE_ORG = {
  key: 'team-override',
  name: 'Team Override Org',
  admin: {
    email: 'admin@teams.local',
    password: 'admin',
    name: 'Team Admin',
    role: UserRole.ADMIN,
    systemRole: SystemRole.CUSTOMER,
    emailVerified: true,
    hasAcceptedMarketing: false,
  },
  subscription: {
    type: 'seat',
    noOfSeats: 5,
    pricePerSeat: 10,
    renewalCycle: RenewalCycle.MONTHLY,
    billingInfo: {
      companyName: 'Team Company',
      street: 'Team Street',
      houseNumber: '3',
      postalCode: '20095',
      city: 'Team City',
      country: 'Germany',
    },
  },
  members: [
    { email: 'tina@teams.local', name: 'Tina Wagner', consumedCredits: 100 },
    { email: 'olaf@teams.local', name: 'Olaf Klein', consumedCredits: 100 },
  ],
  teams: ['Datenschutz', 'Verwaltung'],
  memberships: {
    Datenschutz: ['tina@teams.local'],
    Verwaltung: ['olaf@teams.local'],
  },
  permittedModels: [
    { modelKey: 'languageModel', isDefault: true, anonymousOnly: false },
    {
      modelKey: 'anthropicLanguageModel',
      isDefault: false,
      anonymousOnly: false,
    },
    { modelKey: 'azureLanguageModel', isDefault: false, anonymousOnly: false },
    { modelKey: 'embeddingModel', isDefault: true, anonymousOnly: false },
    { modelKey: 'imageGenerationModel', isDefault: true, anonymousOnly: false },
  ],
  teamModelGrants: {
    Datenschutz: ['mistralLanguageModel', 'geminiLanguageModel'],
  },
} as const satisfies OrgFixture;
