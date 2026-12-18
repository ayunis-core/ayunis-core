import { SurfaceScope } from 'src/config/surface-scope';
import { FeatureFlag } from 'src/config/feature-flag';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { Request } from 'express';

export type SurfaceFraming = {
  readonly documents: readonly string[];
} & (
  | {
      readonly originsEnvKey: string;
      readonly defaultOrigins: readonly string[];
    }
  | {
      readonly resolveOrigins: (
        request: Request,
      ) => readonly string[] | Promise<readonly string[]>;
    }
);

export interface SurfaceDefinition {
  readonly signIn: 'cookie' | 'token' | 'visitor';
  readonly staticPrefix: string;
  readonly scopes: readonly SurfaceScope[];
  readonly run: {
    readonly profile: { readonly id: string };
    readonly capabilities: readonly string[];
  } | null;
  readonly clientTools: readonly ToolType[];
  readonly webShellPaths?: readonly string[];
  readonly featureFlag: SettableFeatureFlag | null;
  readonly framing: SurfaceFraming | null;
  readonly manifest: {
    readonly taskPane: string;
    readonly events?: string;
    readonly classicEvents?: string;
  } | null;
}

const outlookPrefix = '/outlook';
const excelPrefix = '/excel';
const outlookLaunchDocuments = {
  taskPane: 'taskpane.html',
  events: 'events.html',
} as const;
const excelLaunchDocuments = {
  taskPane: 'taskpane.html',
} as const;

const wordLaunchDocuments = { taskPane: 'taskpane.html' } as const;

// Capability order is observable in the tools and the composed prompt.
export const SURFACE_REGISTRY = {
  web: {
    signIn: 'cookie',
    staticPrefix: '/',
    scopes: [],
    run: {
      profile: { id: 'chat' },
      capabilities: [
        'dateTime',
        'dataHandling',
        'anonymization',
        'behavior',
        'legalReferences',
        'customInstructions',
        'askUser',
        'codeExecution',
        'emailCalendar',
        'filesChartsMap',
        'artifacts',
        'skillUse',
        'skillManagement',
        'routines',
        'anonymizationException',
        'internet',
        'imageGeneration',
        'threadSources',
        'knowledgeBases',
        'recordings',
        'oparl',
        'notificationContext',
        'releaseNoteContext',
        'recordingContext',
        'onboarding',
        'featureGuide',
        'workspaceInstructions',
        'adoption',
        'memory',
        'chatHistory',
        'mcpActivation',
        'mcp',
      ],
    },
    clientTools: [
      ToolType.ASK_USER,
      ToolType.SEND_EMAIL,
      ToolType.CREATE_CALENDAR_EVENT,
      ToolType.CREATE_SKILL,
      ToolType.EDIT_SKILL,
      ToolType.INSTALL_MARKETPLACE_SKILL,
      ToolType.CREATE_ROUTINE,
      ToolType.EDIT_ROUTINE,
    ],
    featureFlag: null,
    framing: null,
    manifest: null,
  },
  outlook: {
    signIn: 'token',
    staticPrefix: outlookPrefix,
    scopes: [
      SurfaceScope.ACADEMY_READ,
      SurfaceScope.CHAT,
      SurfaceScope.CHAT_SETTINGS_READ,
      SurfaceScope.MODELS_READ,
      SurfaceScope.SESSION,
      SurfaceScope.UPLOADS,
      SurfaceScope.VOICE,
    ],
    run: {
      profile: { id: 'outlook' },
      capabilities: [
        'dateTime',
        'dataHandling',
        'anonymization',
        'behavior',
        'replyLanguage',
        'legalReferences',
        'outlookAddIn',
        'customInstructions',
        'internet',
        'threadSources',
        'knowledgeBases',
        'recordings',
        'oparl',
        'notificationContext',
        'releaseNoteContext',
        'workspaceInstructions',
        'chatHistory',
        'mcp',
      ],
    },
    clientTools: [
      ToolType.OUTLOOK_READ_EMAIL,
      ToolType.OUTLOOK_READ_ATTACHMENT,
      ToolType.OUTLOOK_DRAFT_EMAIL,
      ToolType.OUTLOOK_MOVE_EMAIL_TO_COMPOSER,
      ToolType.OUTLOOK_SAVE_EMAIL_TO_DRAFT,
    ],
    featureFlag: null,
    webShellPaths: ['/login', '/handoff'],
    framing: {
      documents: Object.values(outlookLaunchDocuments),
      originsEnvKey: 'OUTLOOK_ADDIN_FRAME_ORIGINS',
      defaultOrigins: [
        'https://outlook.office.com',
        'https://outlook.office365.com',
        'https://outlook.cloud.microsoft',
        'https://outlook.live.com',
      ],
    },
    manifest: {
      ...outlookLaunchDocuments,
      classicEvents: 'events-classic.js',
    },
  },
  excel: {
    signIn: 'token',
    staticPrefix: excelPrefix,
    scopes: [
      SurfaceScope.ACADEMY_READ,
      SurfaceScope.ARTIFACTS_READ,
      SurfaceScope.CHAT,
      SurfaceScope.CHAT_SETTINGS_READ,
      SurfaceScope.MODELS_READ,
      SurfaceScope.SESSION,
      SurfaceScope.UPLOADS,
      SurfaceScope.VOICE,
    ],
    run: {
      profile: { id: 'excel' },
      capabilities: [
        'dateTime',
        'dataHandling',
        'anonymization',
        'behavior',
        'replyLanguage',
        'legalReferences',
        'excelAddIn',
        'customInstructions',
        'internet',
        'threadSources',
        'knowledgeBases',
        'recordings',
        'oparl',
        'notificationContext',
        'releaseNoteContext',
        'workspaceInstructions',
        'chatHistory',
        'mcp',
      ],
    },
    clientTools: [
      ToolType.EXCEL_READ_RANGE,
      ToolType.EXCEL_EDIT_WORKSHEET,
      ToolType.EXCEL_DELETE_WORKSHEET,
    ],
    featureFlag: FeatureFlag.ExcelAddin,
    webShellPaths: ['/login', '/handoff'],
    framing: {
      documents: Object.values(excelLaunchDocuments),
      originsEnvKey: 'EXCEL_ADDIN_FRAME_ORIGINS',
      defaultOrigins: ['https://excel.cloud.microsoft'],
    },
    manifest: excelLaunchDocuments,
  },
  word: {
    signIn: 'token',
    staticPrefix: '/word',
    scopes: [
      SurfaceScope.ACADEMY_READ,
      SurfaceScope.ARTIFACTS_READ,
      SurfaceScope.CHAT,
      SurfaceScope.CHAT_SETTINGS_READ,
      SurfaceScope.MODELS_READ,
      SurfaceScope.SESSION,
      SurfaceScope.UPLOADS,
      SurfaceScope.VOICE,
    ],
    run: {
      profile: { id: 'word' },
      capabilities: [
        'dateTime',
        'dataHandling',
        'anonymization',
        'behavior',
        'replyLanguage',
        'legalReferences',
        'wordAddIn',
        'customInstructions',
        'internet',
        'threadSources',
        'knowledgeBases',
        'recordings',
        'oparl',
        'notificationContext',
        'releaseNoteContext',
        'workspaceInstructions',
        'chatHistory',
        'mcp',
      ],
    },
    clientTools: [ToolType.WORD_READ_DOCUMENT],
    webShellPaths: ['/login', '/handoff'],
    featureFlag: FeatureFlag.WordAddin,
    framing: {
      documents: Object.values(wordLaunchDocuments),
      originsEnvKey: 'WORD_ADDIN_FRAME_ORIGINS',
      // Empty until the Word for the web frame chain is verified (AYC-2208).
      defaultOrigins: [],
    },
    manifest: wordLaunchDocuments,
  },
  website: {
    signIn: 'visitor',
    staticPrefix: '/embed',
    scopes: [],
    run: null,
    clientTools: [],
    featureFlag: null,
    framing: null,
    manifest: null,
  },
} as const satisfies Record<string, SurfaceDefinition>;

type Registry = typeof SURFACE_REGISTRY;
type SurfaceId = keyof Registry;

export type TokenSurfaceId = {
  [Id in SurfaceId]: Registry[Id]['signIn'] extends 'token' ? Id : never;
}[SurfaceId];

export type ManifestSurfaceId = {
  [Id in SurfaceId]: Registry[Id]['manifest'] extends null ? never : Id;
}[SurfaceId];

export const TOKEN_SURFACES = (
  Object.keys(SURFACE_REGISTRY) as SurfaceId[]
).filter((id): id is TokenSurfaceId => SURFACE_REGISTRY[id].signIn === 'token');

/**
 * Whether each settable flag is on where the surface is used: resolved for
 * the signed-in user's org, or by server config where no org is known.
 */
export type SurfaceFeatureFlags = Readonly<
  Record<SettableFeatureFlag, boolean>
>;

export function getTokenSurfaceScopes(
  client: TokenSurfaceId | null,
  flags: SurfaceFeatureFlags,
): readonly SurfaceScope[] {
  if (!client) return [];
  if (!isTokenSurfaceEnabled(client, flags)) {
    return [SurfaceScope.SESSION];
  }
  return SURFACE_REGISTRY[client].scopes;
}

export function isTokenSurfaceEnabled(
  client: TokenSurfaceId,
  flags: SurfaceFeatureFlags,
): boolean {
  return isSurfaceEnabled(SURFACE_REGISTRY[client], flags);
}

export function isSurfaceEnabled(
  surface: SurfaceDefinition,
  flags: SurfaceFeatureFlags,
): boolean {
  return surface.featureFlag === null || flags[surface.featureFlag];
}
