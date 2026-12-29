import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import * as z from 'zod';

// Import translation files directly
import enAuth from './shared/locales/en/auth.json';
import deAuth from './shared/locales/de/auth.json';
import enCommon from './shared/locales/en/common.json';
import deCommon from './shared/locales/de/common.json';
import enAdminSettingsLayout from './shared/locales/en/admin-settings-layout.json';
import deAdminSettingsLayout from './shared/locales/de/admin-settings-layout.json';
import enAdminSettingsModels from './shared/locales/en/admin-settings-models.json';
import deAdminSettingsModels from './shared/locales/de/admin-settings-models.json';
import enAdminSettingsUsers from './shared/locales/en/admin-settings-users.json';
import deAdminSettingsUsers from './shared/locales/de/admin-settings-users.json';
import enAdminSettingsIntegrations from './shared/locales/en/admin-settings-integrations.json';
import deAdminSettingsIntegrations from './shared/locales/de/admin-settings-integrations.json';
import enAdminSettingsUsage from './shared/locales/en/admin-settings-usage.json';
import deAdminSettingsUsage from './shared/locales/de/admin-settings-usage.json';
import enAdminSettingsTeams from './shared/locales/en/admin-settings-teams.json';
import deAdminSettingsTeams from './shared/locales/de/admin-settings-teams.json';
import enAdminSettingsCreditLimits from './shared/locales/en/admin-settings-credit-limits.json';
import deAdminSettingsCreditLimits from './shared/locales/de/admin-settings-credit-limits.json';
import enSuperAdminSettingsLayout from './shared/locales/en/super-admin-settings-layout.json';
import deSuperAdminSettingsLayout from './shared/locales/de/super-admin-settings-layout.json';
import enSuperAdminSettingsOrgs from './shared/locales/en/super-admin-settings-orgs.json';
import deSuperAdminSettingsOrgs from './shared/locales/de/super-admin-settings-orgs.json';
import enSuperAdminSettingsOrg from './shared/locales/en/super-admin-settings-org.json';
import deSuperAdminSettingsOrg from './shared/locales/de/super-admin-settings-org.json';
import enSettings from './shared/locales/en/settings.json';
import deSettings from './shared/locales/de/settings.json';
import enChat from './shared/locales/en/chat.json';
import deChat from './shared/locales/de/chat.json';
import enChats from './shared/locales/en/chats.json';
import deChats from './shared/locales/de/chats.json';
import enInstall from './shared/locales/en/install.json';
import deInstall from './shared/locales/de/install.json';
import enInstallIntegration from './shared/locales/en/install-integration.json';
import deInstallIntegration from './shared/locales/de/install-integration.json';
import enInstallRoutine from './shared/locales/en/install-routine.json';
import deInstallRoutine from './shared/locales/de/install-routine.json';
import enWorkspaces from './shared/locales/en/workspaces.json';
import deWorkspaces from './shared/locales/de/workspaces.json';
import enWorkspace from './shared/locales/en/workspace.json';
import deWorkspace from './shared/locales/de/workspace.json';
import enSkills from './shared/locales/en/skills.json';
import deSkills from './shared/locales/de/skills.json';
import enSkill from './shared/locales/en/skill.json';
import enRoutines from './shared/locales/en/routines.json';
import deRoutines from './shared/locales/de/routines.json';
import enInbox from './shared/locales/en/inbox.json';
import deInbox from './shared/locales/de/inbox.json';
import enReleaseNotes from './shared/locales/en/release-notes.json';
import deReleaseNotes from './shared/locales/de/release-notes.json';
import enAdventCalendar from './shared/locales/en/advent-calendar.json';
import deAdventCalendar from './shared/locales/de/advent-calendar.json';
import deSkill from './shared/locales/de/skill.json';
import enKnowledgeBases from './shared/locales/en/knowledge-bases.json';
import deKnowledgeBases from './shared/locales/de/knowledge-bases.json';
import enOwnership from './shared/locales/en/ownership.json';
import enRecordings from './shared/locales/en/recordings.json';
import enRecordingTemplates from './shared/locales/en/recording-templates.json';
import deRecordings from './shared/locales/de/recordings.json';
import deRecordingTemplates from './shared/locales/de/recording-templates.json';
import deOwnership from './shared/locales/de/ownership.json';
import enSuperAdminSettingsSkills from './shared/locales/en/super-admin-settings-skills.json';
import deSuperAdminSettingsSkills from './shared/locales/de/super-admin-settings-skills.json';
import enSuperAdminSettingsCreditRates from './shared/locales/en/super-admin-settings-credit-rates.json';
import deSuperAdminSettingsCreditRates from './shared/locales/de/super-admin-settings-credit-rates.json';
import enSuperAdminSettingsSuperAdmins from './shared/locales/en/super-admin-settings-super-admins.json';
import deSuperAdminSettingsSuperAdmins from './shared/locales/de/super-admin-settings-super-admins.json';
import enSuperAdminSettingsUsers from './shared/locales/en/super-admin-settings-users.json';
import deSuperAdminSettingsUsers from './shared/locales/de/super-admin-settings-users.json';
import enSuperAdminSettingsAcademy from './shared/locales/en/super-admin-settings-academy.json';
import deSuperAdminSettingsAcademy from './shared/locales/de/super-admin-settings-academy.json';
import enAcademy from './shared/locales/en/academy.json';
import deAcademy from './shared/locales/de/academy.json';
import enArtifacts from './shared/locales/en/artifacts.json';
import deArtifacts from './shared/locales/de/artifacts.json';
import enSuperAdminSettingsPlatformConfig from './shared/locales/en/super-admin-settings-platform-config.json';
import deSuperAdminSettingsPlatformConfig from './shared/locales/de/super-admin-settings-platform-config.json';
import enSuperAdminSettingsAppAlerts from './shared/locales/en/super-admin-settings-app-alerts.json';
import deSuperAdminSettingsAppAlerts from './shared/locales/de/super-admin-settings-app-alerts.json';
import enSuperAdminSettingsAdventCalendar from './shared/locales/en/super-admin-settings-advent-calendar.json';
import deSuperAdminSettingsAdventCalendar from './shared/locales/de/super-admin-settings-advent-calendar.json';
import enSuperAdminSettingsOparl from './shared/locales/en/super-admin-settings-oparl.json';
import enSuperAdminSettingsFeatureFlags from './shared/locales/en/super-admin-settings-feature-flags.json';
import deSuperAdminSettingsFeatureFlags from './shared/locales/de/super-admin-settings-feature-flags.json';
import deSuperAdminSettingsOparl from './shared/locales/de/super-admin-settings-oparl.json';
import enSuperAdminSettingsAnonymization from './shared/locales/en/super-admin-settings-anonymization.json';
import deSuperAdminSettingsAnonymization from './shared/locales/de/super-admin-settings-anonymization.json';
import enAdminSettingsSecurity from './shared/locales/en/admin-settings-security.json';
import deAdminSettingsSecurity from './shared/locales/de/admin-settings-security.json';
import enAdminSettingsAcademy from './shared/locales/en/admin-settings-academy.json';
import deAdminSettingsAcademy from './shared/locales/de/admin-settings-academy.json';
import enAdminSettingsAnonymization from './shared/locales/en/admin-settings-anonymization.json';
import deAdminSettingsAnonymization from './shared/locales/de/admin-settings-anonymization.json';
import enAdminSettingsOparl from './shared/locales/en/admin-settings-oparl.json';
import enAdminSettingsEnvironments from './shared/locales/en/admin-settings-environments.json';
import deAdminSettingsOparl from './shared/locales/de/admin-settings-oparl.json';
import deAdminSettingsEnvironments from './shared/locales/de/admin-settings-environments.json';
import enAdminSettingsRoles from './shared/locales/en/admin-settings-roles.json';
import deAdminSettingsRoles from './shared/locales/de/admin-settings-roles.json';
import enAdminSettingsRetention from './shared/locales/en/admin-settings-retention.json';
import deAdminSettingsRetention from './shared/locales/de/admin-settings-retention.json';
import enAdminSettingsLetterheads from './shared/locales/en/admin-settings-letterheads.json';
import deAdminSettingsLetterheads from './shared/locales/de/admin-settings-letterheads.json';
import enAdminSettingsConnections from './shared/locales/en/admin-settings-connections.json';
import deAdminSettingsConnections from './shared/locales/de/admin-settings-connections.json';
import enAdminSettingsApiKeys from './shared/locales/en/admin-settings-api-keys.json';
import deAdminSettingsApiKeys from './shared/locales/de/admin-settings-api-keys.json';
import enMcpUserConfig from './shared/locales/en/mcp-user-config.json';
import deMcpUserConfig from './shared/locales/de/mcp-user-config.json';
import enAdminSettingsInstructions from './shared/locales/en/admin-settings-instructions.json';
import deAdminSettingsInstructions from './shared/locales/de/admin-settings-instructions.json';
import enGettingStarted from './shared/locales/en/getting-started.json';
import deGettingStarted from './shared/locales/de/getting-started.json';
import enWelcomeVideo from './shared/locales/en/welcome-video.json';
import deWelcomeVideo from './shared/locales/de/welcome-video.json';

const resources = {
  en: {
    auth: enAuth,
    common: enCommon,
    'admin-settings-layout': enAdminSettingsLayout,
    'admin-settings-models': enAdminSettingsModels,
    'admin-settings-users': enAdminSettingsUsers,
    'admin-settings-integrations': enAdminSettingsIntegrations,
    'admin-settings-usage': enAdminSettingsUsage,
    'admin-settings-teams': enAdminSettingsTeams,
    'admin-settings-credit-limits': enAdminSettingsCreditLimits,
    'super-admin-settings-layout': enSuperAdminSettingsLayout,
    'super-admin-settings-orgs': enSuperAdminSettingsOrgs,
    'super-admin-settings-org': enSuperAdminSettingsOrg,
    settings: enSettings,
    chat: enChat,
    chats: enChats,
    install: enInstall,
    'install-integration': enInstallIntegration,
    'install-routine': enInstallRoutine,
    skills: enSkills,
    routines: enRoutines,
    inbox: enInbox,
    'release-notes': enReleaseNotes,
    'advent-calendar': enAdventCalendar,
    workspaces: enWorkspaces,
    workspace: enWorkspace,
    skill: enSkill,
    'knowledge-bases': enKnowledgeBases,
    ownership: enOwnership,
    recordings: enRecordings,
    'recording-templates': enRecordingTemplates,
    'super-admin-settings-skills': enSuperAdminSettingsSkills,
    'super-admin-settings-credit-rates': enSuperAdminSettingsCreditRates,
    'super-admin-settings-super-admins': enSuperAdminSettingsSuperAdmins,
    'super-admin-settings-users': enSuperAdminSettingsUsers,
    'super-admin-settings-anonymization': enSuperAdminSettingsAnonymization,
    'super-admin-settings-academy': enSuperAdminSettingsAcademy,
    academy: enAcademy,
    artifacts: enArtifacts,
    'super-admin-settings-platform-config': enSuperAdminSettingsPlatformConfig,
    'super-admin-settings-app-alerts': enSuperAdminSettingsAppAlerts,
    'super-admin-settings-advent-calendar': enSuperAdminSettingsAdventCalendar,
    'super-admin-settings-oparl': enSuperAdminSettingsOparl,
    'super-admin-settings-feature-flags': enSuperAdminSettingsFeatureFlags,
    'admin-settings-security': enAdminSettingsSecurity,
    'admin-settings-academy': enAdminSettingsAcademy,
    'admin-settings-anonymization': enAdminSettingsAnonymization,
    'admin-settings-oparl': enAdminSettingsOparl,
    'admin-settings-environments': enAdminSettingsEnvironments,
    'admin-settings-roles': enAdminSettingsRoles,
    'admin-settings-retention': enAdminSettingsRetention,
    'admin-settings-letterheads': enAdminSettingsLetterheads,
    'admin-settings-connections': enAdminSettingsConnections,
    'admin-settings-api-keys': enAdminSettingsApiKeys,
    'mcp-user-config': enMcpUserConfig,
    'admin-settings-instructions': enAdminSettingsInstructions,
    'getting-started': enGettingStarted,
    'welcome-video': enWelcomeVideo,
  },
  de: {
    auth: deAuth,
    common: deCommon,
    'admin-settings-layout': deAdminSettingsLayout,
    'admin-settings-models': deAdminSettingsModels,
    'admin-settings-users': deAdminSettingsUsers,
    'admin-settings-integrations': deAdminSettingsIntegrations,
    'admin-settings-usage': deAdminSettingsUsage,
    'admin-settings-teams': deAdminSettingsTeams,
    'admin-settings-credit-limits': deAdminSettingsCreditLimits,
    'super-admin-settings-layout': deSuperAdminSettingsLayout,
    'super-admin-settings-orgs': deSuperAdminSettingsOrgs,
    'super-admin-settings-org': deSuperAdminSettingsOrg,
    settings: deSettings,
    chat: deChat,
    chats: deChats,
    install: deInstall,
    'install-integration': deInstallIntegration,
    'install-routine': deInstallRoutine,
    skills: deSkills,
    routines: deRoutines,
    inbox: deInbox,
    'release-notes': deReleaseNotes,
    'advent-calendar': deAdventCalendar,
    workspaces: deWorkspaces,
    workspace: deWorkspace,
    skill: deSkill,
    'knowledge-bases': deKnowledgeBases,
    ownership: deOwnership,
    recordings: deRecordings,
    'recording-templates': deRecordingTemplates,
    'super-admin-settings-skills': deSuperAdminSettingsSkills,
    'super-admin-settings-credit-rates': deSuperAdminSettingsCreditRates,
    'super-admin-settings-super-admins': deSuperAdminSettingsSuperAdmins,
    'super-admin-settings-users': deSuperAdminSettingsUsers,
    'super-admin-settings-anonymization': deSuperAdminSettingsAnonymization,
    'super-admin-settings-academy': deSuperAdminSettingsAcademy,
    academy: deAcademy,
    artifacts: deArtifacts,
    'super-admin-settings-platform-config': deSuperAdminSettingsPlatformConfig,
    'super-admin-settings-app-alerts': deSuperAdminSettingsAppAlerts,
    'super-admin-settings-advent-calendar': deSuperAdminSettingsAdventCalendar,
    'super-admin-settings-oparl': deSuperAdminSettingsOparl,
    'super-admin-settings-feature-flags': deSuperAdminSettingsFeatureFlags,
    'admin-settings-security': deAdminSettingsSecurity,
    'admin-settings-academy': deAdminSettingsAcademy,
    'admin-settings-anonymization': deAdminSettingsAnonymization,
    'admin-settings-oparl': deAdminSettingsOparl,
    'admin-settings-environments': deAdminSettingsEnvironments,
    'admin-settings-roles': deAdminSettingsRoles,
    'admin-settings-retention': deAdminSettingsRetention,
    'admin-settings-letterheads': deAdminSettingsLetterheads,
    'admin-settings-connections': deAdminSettingsConnections,
    'admin-settings-api-keys': deAdminSettingsApiKeys,
    'mcp-user-config': deMcpUserConfig,
    'admin-settings-instructions': deAdminSettingsInstructions,
    'getting-started': deGettingStarted,
    'welcome-video': deWelcomeVideo,
  },
};

const detectionOptions = {
  order: ['localStorage'],
  lookupLocalStorage: 'ayunis-language',
  caches: ['localStorage'],
};

// Validators that carry no explicit message fall back to zod's built-in
// copy, which is English unless a locale is configured. i18next emits
// languageChanged during init, so the handler below covers the initial
// language too.
function applyZodLocale(lng: string): void {
  z.config(lng.startsWith('en') ? z.locales.en() : z.locales.de());
}

// Keep <html lang> in sync with the active locale. A mismatched lang
// (e.g. lang="en" on German content) triggers Chrome auto-translate,
// which rewrites DOM text nodes and corrupts streamed assistant messages.
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
  applyZodLocale(lng);
});

void i18n
  .use(LanguageDetector)
  // pass the i18n instance to react-i18next.
  .use(initReactI18next)
  // init i18next
  // for all options read: https://www.i18next.com/overview/configuration-options
  .init({
    resources,
    fallbackLng: 'de',
    supportedLngs: ['en', 'de'],

    detection: detectionOptions,

    interpolation: {
      escapeValue: false, // not needed for react as it escapes by default
    },
  });

export default i18n;
