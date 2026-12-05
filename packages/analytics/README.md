# Ayunis analytics

`@ayunis/analytics/openpanel` is the one OpenPanel tracking plan (v1,
AYC-1723, extended by v2, AYC-2322) for every app that tracks into the
`ayunis-core` OpenPanel project. Each host creates its own client and passes
it to the functions below; the package holds no client of its own.

## Privacy rules

Properties are enums, booleans or known catalogue IDs only: never content,
titles, filenames, URLs, free text, names, emails or entity IDs. The
`OpenPanelEvents` type enforces each event's exact properties, so a new event
or property is added to the catalogue first.

## Client

`createOpenPanel` returns `null` unless the deployment configured both the API
URL and the client ID, and a client outside production sends nothing. Every
event carries the `surface` global property (`web` or `outlook`) of the app
that created the client, and the referrer is reduced to its origin.
`trackOpenPanelEvent` accepts only catalogue events, does nothing without a
client and swallows SDK failures, so tracking never breaks the tracked action.

## Interaction context

`threadInteractionContext` derives a chat event's interaction context from a
thread: workspace, anonymous mode, attached knowledge bases, sources and
integrations, the mode (`model` for a picked model) and the `origin` kind
(`chat`, `routine`, `notification`, `release_note`, `onboarding`,
`feature_guide`, `recording`; never the origin's ID). It omits every field
when the thread isn't loaded. `shared_workspace` is true when the thread's
workspace has more than one member; the host passes the count as
`workspaceMemberCount` when it loaded the members, and the property is
omitted without a workspace or a count instead of guessed. The Outlook
add-in passes none, since its token may not read workspaces, so its events
omit it.

The recording events (`recording_created` with `has_audio`, `named` and
`workspace_context`, `recording_audio_added`, `recording_summary_retried`,
`recording_speaker_renamed`) carry no other properties, and the
recording-summary `productive_outcome`s (`summary_copied`, `summary_exported`
with its format, `summary_edited`, all with `output_type: 'recording_summary'`)
are sent outside a chat, so their type requires `origin: 'recording'` and
forbids the rest of the interaction context. The routine events carry only
`routine_created`'s `frequency`, `internet_access` and `mode` (a `ModelMode`,
`model` for a picked model, `default` when the user's default model was kept;
never the name, prompt, time, allowed domains or model ID) and
`routine_enabled_changed`'s `enabled`; `routine_run_manually`,
`routine_deleted` and `routine_result_opened` have no properties.

`chatStartedProperties` derives `chat_started` from a started chat and the
resources attached at start. `chatOutcomeContext` adds to a chat
`productive_outcome`'s interaction context the context use counts (see
below) over every tool call of the thread the host holds, omitted like the
other fields while the thread isn't loaded. `answer_copied` carries `method`:
`button` for the copy button, `selection` for answer text selected and
copied by keyboard or context menu. The Outlook add-in additionally sends
`addin_opened` and its draft card outcomes (`email_reply_opened` with
`recipients`, `email_inserted`).

The workspace events carry no IDs, names or emails: `workspace_members_added`
with the `count` one add action added, `workspace_member_removed`,
`workspace_left` and `workspace_member_role_changed` with the member's new
`workspace_role`. It is not named `role`: event properties override the
global ones, so that would replace the org `role` on the event.
`skill_created` and `knowledge_base_created` carry `workspace_context`.

## Identity

`identifyOpenPanelUser` sets the pseudonymous identity (user UUID as profile,
org UUID as group ID and name, plus the `role`/`system_role` global
properties) once per identity and starts over for a different user.
`clearOpenPanelIdentity` removes it again, keeping the surface.
`setOpenPanelOnboardingStage` applies an `onboarding_stage` only when it was
derived for the identified user.

## Run funnel

`createRunFunnelTracker` follows one run stream: `run_started` when a sent
message's stream returns that message, with `thread_turn` and `voice_input`,
and `ai_output_delivered` at most once per run in a tab when the stream reaches
the run's closing session event without an error or abort, with the "used"
flags and the context use counts of the run's tool calls that did not fail.

## Context use

The tool calls that returned a result without an error are counted by kind:
`knowledge_base_uses`, `source_uses`, `recording_uses`, `oparl_uses`,
`internet_search_uses`, `integration_uses`, `skill_uses`, `artifact_uses`,
`code_execution_uses`, `memory_uses` and `chat_history_uses`; never tool
names, arguments or results. The host passes the tools it registers by name
(such as its tool cards): unknown names that are no built-in tool count as
integrations, and a registration with `createsArtifact` as an artifact.
