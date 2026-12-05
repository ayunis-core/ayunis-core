import type {
  GetThreadResponseDto,
  MeResponseDtoRole,
  MeResponseDtoSystemRole,
  ModelMode,
  OnboardingStage,
  RecordingSummaryExportFormat,
  RoutineFrequency,
  RoutineInternetAccess,
  ToggleFavoriteDtoReferenceType,
  UpdateWorkspaceMemberRoleDtoRole,
} from '@ayunis/api-client/schemas';
import {
  contextUseCounts,
  successfulToolKinds,
  type ContextUseCounts,
} from './context-use';
import type { SurfaceTools } from './tool-usage';

/**
 * Tracking plan v1 (AYC-1723), extended by v2 (AYC-2322). Properties are
 * enums, booleans or known catalogue IDs only: never content, titles,
 * filenames, URLs, free text, names, emails or entity IDs.
 */

/** The app an event was sent from. */
export type OpenPanelSurface = 'web' | 'outlook';

/** Set from the signed-in user and removed again when their identity is cleared. */
export type OpenPanelIdentityProperties = {
  role: MeResponseDtoRole;
  system_role: MeResponseDtoSystemRole;
  /** `completed`: every step visible to the user's role is checked. */
  onboarding_stage: 'not_started' | 'started' | 'completed' | 'dismissed';
};

export type OpenPanelGlobalProperties = OpenPanelIdentityProperties & {
  surface: OpenPanelSurface;
};

type ThreadOriginKind = GetThreadResponseDto['origin']['kind'];

/** Fields of a thread that isn't loaded are omitted, never reported as false. */
export type InteractionContext = {
  workspace_context?: boolean;
  anonymous_mode?: boolean;
  has_knowledge_base?: boolean;
  has_source?: boolean;
  has_integration?: boolean;
  mode?: ModelMode | 'model';
  /** Why the thread exists, without the ID of the routine, recording, etc. */
  origin?: ThreadOriginKind;
  /**
   * The thread's workspace has more than one member. Omitted without a
   * workspace or while the host doesn't know the member count.
   */
  shared_workspace?: boolean;
};

/** Like the interaction context, the counts are omitted while the thread isn't loaded. */
export type ChatOutcomeContext = InteractionContext & Partial<ContextUseCounts>;

export type ThreadTurn = 'first' | 'follow_up';

/** Flags from the run's tool calls that did not end in an error. */
export type RunToolUsage = {
  used_knowledge_base: boolean;
  used_source: boolean;
  used_internet_search: boolean;
  used_skill: boolean;
  used_integration: boolean;
  created_artifact: boolean;
};

export type ChatProductiveOutcome =
  | {
      outcome_type: 'answer_copied';
      output_type: 'answer';
      /** `selection`: text selected in the answer and copied by keyboard or context menu. */
      method: 'button' | 'selection';
    }
  | { outcome_type: 'code_copied'; output_type: 'code' }
  | {
      outcome_type: 'artifact_exported';
      output_type: 'document';
      format: 'docx' | 'pdf';
    }
  | {
      outcome_type: 'artifact_exported';
      output_type: 'spreadsheet';
      format: 'xlsx' | 'csv';
    }
  | {
      outcome_type: 'artifact_edited';
      output_type: 'document' | 'spreadsheet';
    }
  | {
      outcome_type: 'visual_downloaded';
      output_type: 'diagram' | 'chart' | 'image';
      format: 'png' | 'svg';
    }
  | {
      outcome_type: 'email_handed_off';
      output_type: 'email';
      format: 'mailto' | 'clipboard';
    }
  | {
      outcome_type: 'calendar_event_downloaded';
      output_type: 'calendar_event';
      format: 'ics';
    };

/** The Outlook add-in's draft card actions, once Outlook opened or filled the reply. */
export type OutlookDraftOutcome =
  | {
      outcome_type: 'email_reply_opened';
      output_type: 'email';
      recipients: 'all' | 'sender';
    }
  | { outcome_type: 'email_inserted'; output_type: 'email' };

/**
 * Sent from the recording page, outside a chat, so of the interaction context
 * only the origin, which outcomes are broken down by.
 */
type RecordingSummaryOutcome = { origin: 'recording' } & (
  | { outcome_type: 'summary_copied'; output_type: 'recording_summary' }
  | {
      outcome_type: 'summary_exported';
      output_type: 'recording_summary';
      format: RecordingSummaryExportFormat;
    }
  | { outcome_type: 'summary_edited'; output_type: 'recording_summary' }
);

/** `undefined` marks an event without properties. */
export type OpenPanelEvents = {
  chat_started: InteractionContext & { has_skill: boolean };
  run_started: InteractionContext & {
    thread_turn: ThreadTurn;
    voice_input: boolean;
  };
  /** The counts are the run's own tool calls. */
  ai_output_delivered: InteractionContext & {
    thread_turn: ThreadTurn;
  } & RunToolUsage &
    ContextUseCounts;
  /** A chat outcome counts the tool calls of the whole thread before it. */
  productive_outcome:
    | (ChatOutcomeContext & (ChatProductiveOutcome | OutlookDraftOutcome))
    | RecordingSummaryOutcome;
  /** The Outlook add-in's task pane opened signed in. */
  addin_opened: undefined;
  workspace_created: undefined;
  /** `count`: the members one add action added, without those already in. */
  workspace_members_added: { count: number };
  workspace_member_removed: undefined;
  workspace_left: undefined;
  /** Not `role`, which would override the global org role on this event. */
  workspace_member_role_changed: {
    workspace_role: UpdateWorkspaceMemberRoleDtoRole;
  };
  knowledge_base_created: { workspace_context: boolean };
  skill_installed: { marketplace_slug: string };
  skill_created: { workspace_context: boolean };
  integration_installed: { marketplace_slug: string };
  /** `null` for custom integrations, whose name must never be sent. */
  integration_connected: { marketplace_slug: string | null };
  routine_installed: { marketplace_slug: string };
  /** `default`: the user's default model was kept. */
  routine_created: {
    frequency: RoutineFrequency;
    internet_access: RoutineInternetAccess;
    mode: ModelMode | 'model' | 'default';
  };
  routine_enabled_changed: { enabled: boolean };
  routine_run_manually: undefined;
  routine_deleted: undefined;
  /** A thread a routine run created was opened on the chat page. */
  routine_result_opened: undefined;
  /** `named`: the user typed a name instead of leaving it to the AI. */
  recording_created: {
    has_audio: boolean;
    named: boolean;
    workspace_context: boolean;
  };
  /** Audio uploaded to an existing recording that had none. */
  recording_audio_added: undefined;
  recording_summary_retried: undefined;
  recording_speaker_renamed: undefined;
  favorite_added: { resource_type: ToggleFavoriteDtoReferenceType };
  favorite_opened: { resource_type: ToggleFavoriteDtoReferenceType };
  welcome_video_seen: undefined;
  onboarding_chat_started: { stage: OnboardingStage };
  /** `step_id` is a step `id` from the web app's `widgets/onboarding/config`. */
  onboarding_step_toggled: { step_id: string; checked: boolean };
  onboarding_hidden_changed: { hidden: boolean };
};

export type OpenPanelEventName = keyof OpenPanelEvents;

export type OpenPanelEventArgs<Name extends OpenPanelEventName> =
  OpenPanelEvents[Name] extends undefined
    ? []
    : [properties: OpenPanelEvents[Name]];

/** Passed by a host that loaded the members of the thread's workspace. */
export type WorkspaceMemberCount = { readonly workspaceMemberCount?: number };

export type InteractionContextThread = Pick<
  GetThreadResponseDto,
  'workspaceId' | 'isAnonymous' | 'mode' | 'origin'
> &
  Record<'knowledgeBases' | 'sources' | 'mcpIntegrations', readonly unknown[]> &
  WorkspaceMemberCount;

/** A chat the new chat started, with the resources attached at start. */
export interface StartedChat {
  readonly thread: Pick<
    GetThreadResponseDto,
    'workspaceId' | 'isAnonymous' | 'mode' | 'origin'
  > &
    WorkspaceMemberCount;
  readonly skillId?: string;
  readonly sources: readonly unknown[];
  readonly knowledgeBases: readonly unknown[];
  readonly integrations: readonly unknown[];
}

export function chatStartedProperties({
  thread,
  skillId,
  sources,
  knowledgeBases,
  integrations,
}: StartedChat): OpenPanelEvents['chat_started'] {
  return {
    ...threadInteractionContext({
      ...thread,
      sources,
      knowledgeBases,
      mcpIntegrations: integrations,
    }),
    has_skill: Boolean(skillId),
  };
}

export function threadInteractionContext(
  thread: InteractionContextThread | undefined,
): InteractionContext {
  if (!thread) return {};
  return {
    workspace_context: thread.workspaceId !== null,
    anonymous_mode: thread.isAnonymous,
    has_knowledge_base: thread.knowledgeBases.length > 0,
    has_source: thread.sources.length > 0,
    has_integration: thread.mcpIntegrations.length > 0,
    mode: thread.mode ?? 'model',
    origin: thread.origin.kind,
    ...sharedWorkspace(thread),
  };
}

function sharedWorkspace({
  workspaceId,
  workspaceMemberCount,
}: InteractionContextThread): Pick<InteractionContext, 'shared_workspace'> {
  if (workspaceId === null || workspaceMemberCount === undefined) return {};
  return { shared_workspace: workspaceMemberCount > 1 };
}

export function chatOutcomeContext(
  thread:
    | (InteractionContextThread & Pick<GetThreadResponseDto, 'messages'>)
    | undefined,
  surfaceTools: SurfaceTools,
): ChatOutcomeContext {
  if (!thread) return {};
  return {
    ...threadInteractionContext(thread),
    ...contextUseCounts(successfulToolKinds(thread.messages, surfaceTools)),
  };
}
