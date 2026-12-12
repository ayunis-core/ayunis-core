import { registerAs } from '@nestjs/config';
import { FeatureFlag } from 'src/config/feature-flag';
import {
  SETTABLE_FEATURE_FLAGS,
  type SettableFeatureFlag,
} from 'src/iam/feature-flags/domain/settable-feature-flag';
import { releaseNotesConfig } from './release-notes.config';

export { FeatureFlag };

export type FeaturesConfig = Record<FeatureFlag, boolean>;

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

export const settableFeaturesConfig = registerAs(
  'settableFeatures',
  (): SettableFeaturesConfig => {
    const voiceConfigured = isVoiceConfigured();
    const entries = SETTABLE_FEATURE_FLAGS.map((flag) => {
      const { variable, builtInDefault } = SETTABLE_FEATURE_ENV[flag];
      // Read aloud speaks through the voice provider, so without it the
      // server switches read aloud off whatever is set.
      const server =
        flag === FeatureFlag.ReadAloud && !voiceConfigured
          ? false
          : parseServerFeatureSetting(process.env[variable]);
      return [flag, { server, builtInDefault }] as const;
    });
    return Object.fromEntries(entries) as SettableFeaturesConfig;
  },
);

/**
 * Settable flags read here are server config, else their built-in default,
 * and ignore org and platform settings. Per-org decisions go through the
 * feature-flags module.
 */
export const featuresConfig = registerAs('features', (): FeaturesConfig => {
  const settable = settableFeaturesConfig();
  const serverOrDefault = (flag: SettableFeatureFlag): boolean =>
    settable[flag].server ?? settable[flag].builtInDefault;
  return {
    externalSubscriptionsEnabled:
      process.env.APP_ENVIRONMENT === 'cloud' &&
      parseBooleanWithDefault(
        process.env.FEATURE_EXTERNAL_SUBSCRIPTIONS_ENABLED,
        false,
      ),
    releaseNotesEnabled: releaseNotesConfig().announcableOrgId !== null,
    voiceEnabled: isVoiceConfigured(),
    recordingsEnabled: serverOrDefault(FeatureFlag.Recordings),
    readAloudEnabled: serverOrDefault(FeatureFlag.ReadAloud),
    memoryEnabled: serverOrDefault(FeatureFlag.Memory),
    connectorsEnabled: serverOrDefault(FeatureFlag.Connectors),
    oparlEnabled: serverOrDefault(FeatureFlag.Oparl),
    excelAddinEnabled: serverOrDefault(FeatureFlag.ExcelAddin),
  };
});
