import { registerAs } from '@nestjs/config';
import { FeatureFlag } from 'src/config/feature-flag';
import {
  SETTABLE_FEATURE_FLAGS,
  type SettableFeatureFlag,
} from 'src/iam/feature-flags/domain/settable-feature-flag';
import { releaseNotesConfig } from './release-notes.config';

export { FeatureFlag };

/** The flags that follow server config only; settable flags are not here. */
export type ServerConfigFeatureFlag = Exclude<FeatureFlag, SettableFeatureFlag>;

export type FeaturesConfig = Record<ServerConfigFeatureFlag, boolean>;

/** Server config of a settable flag: On, Off, or `null` when not set. */
export type ServerFeatureSetting = boolean | null;

export interface SettableFeatureConfig {
  /** Wins over the org and platform settings when set. */
  server: ServerFeatureSetting;
  /** Applies when no level sets the flag. */
  builtInDefault: boolean;
}

export type SettableFeaturesConfig = Record<
  SettableFeatureFlag,
  SettableFeatureConfig
>;

const SETTABLE_FEATURE_ENV: Record<
  SettableFeatureFlag,
  { variable: string; builtInDefault: boolean }
> = {
  [FeatureFlag.Recordings]: {
    variable: 'FEATURE_RECORDINGS_ENABLED',
    builtInDefault: false,
  },
  [FeatureFlag.Memory]: {
    variable: 'FEATURE_MEMORY_ENABLED',
    builtInDefault: false,
  },
  [FeatureFlag.Connectors]: {
    variable: 'FEATURE_CONNECTORS_ENABLED',
    builtInDefault: false,
  },
  [FeatureFlag.Oparl]: {
    variable: 'FEATURE_OPARL_ENABLED',
    builtInDefault: false,
  },
  [FeatureFlag.ExcelAddin]: {
    variable: 'FEATURE_EXCEL_ADDIN_ENABLED',
    builtInDefault: false,
  },
  [FeatureFlag.ReadAloud]: {
    variable: 'FEATURE_READ_ALOUD_ENABLED',
    builtInDefault: false,
  },
  [FeatureFlag.SlideDecks]: {
    variable: 'FEATURE_SLIDE_DECKS_ENABLED',
    builtInDefault: false,
  },
  [FeatureFlag.RemoteEnvironments]: {
    variable: 'FEATURE_REMOTE_ENVIRONMENTS_ENABLED',
    builtInDefault: false,
  },
};

export const parseServerFeatureSetting = (
  value: string | undefined,
): ServerFeatureSetting => {
  // Treat unset and empty/whitespace as "not set" — copying .env.example
  // sets these to "" via dotenv, which must not lock a flag.
  if (value === undefined || value.trim() === '') return null;
  return value.trim() === 'true';
};

export const parseBooleanWithDefault = (
  value: string | undefined,
  defaultValue: boolean,
): boolean => parseServerFeatureSetting(value) ?? defaultValue;

const isVoiceConfigured = (): boolean =>
  Boolean(process.env.MISTRAL_API_KEY?.trim());

const isConnectorEncryptionKeyConfigured = (): boolean =>
  Boolean(process.env.CONNECTOR_ENCRYPTION_KEY?.trim());

/**
 * Without these the server switches the flag off whatever is set: read aloud
 * speaks through the voice provider, and connectors can't store credentials
 * without their encryption key.
 */
const SERVER_PREREQUISITES: Partial<
  Record<SettableFeatureFlag, () => boolean>
> = {
  [FeatureFlag.ReadAloud]: isVoiceConfigured,
  [FeatureFlag.Connectors]: isConnectorEncryptionKeyConfigured,
};

export const settableFeaturesConfig = registerAs(
  'settableFeatures',
  (): SettableFeaturesConfig => {
    const entries = SETTABLE_FEATURE_FLAGS.map((flag) => {
      const { variable, builtInDefault } = SETTABLE_FEATURE_ENV[flag];
      const prerequisiteMet = SERVER_PREREQUISITES[flag]?.() ?? true;
      const server = prerequisiteMet
        ? parseServerFeatureSetting(process.env[variable])
        : false;
      return [flag, { server, builtInDefault }] as const;
    });
    return Object.fromEntries(entries) as SettableFeaturesConfig;
  },
);

/**
 * The flags that are not settable. Settable flags are decided per org by the
 * feature-flags module, from `settableFeaturesConfig` and the saved settings.
 */
export const featuresConfig = registerAs('features', (): FeaturesConfig => ({
  externalSubscriptionsEnabled:
    process.env.APP_ENVIRONMENT === 'cloud' &&
    parseBooleanWithDefault(
      process.env.FEATURE_EXTERNAL_SUBSCRIPTIONS_ENABLED,
      false,
    ),
  releaseNotesEnabled: releaseNotesConfig().announcableOrgId !== null,
  voiceEnabled: isVoiceConfigured(),
}));
