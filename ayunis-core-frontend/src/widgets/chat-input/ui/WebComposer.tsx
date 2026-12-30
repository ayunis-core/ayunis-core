import type { ReactNode } from 'react';
import {
  useComposer,
  useComposerEnvironment,
  useThread,
  type ChatStartOptions,
} from '@ayunis/chat/engine';
import {
  IntegrationsMenuAction,
  KnowledgeBasesMenuAction,
  SkillBadge,
} from '@ayunis/chat/pieces';
import { Composer } from '@ayunis/chat/ui';
import {
  OnboardingTourTarget,
  TOUR_TARGET,
  type TourTargetName,
} from '@/widgets/onboarding';
import type {
  WebIntegrations,
  WebKnowledgeBases,
  WebSelectedSkill,
} from '@/widgets/chat-input/model/web-resource-menus';

export interface WebComposerProps {
  readonly knowledgeBases: WebKnowledgeBases;
  readonly integrations: WebIntegrations;
  readonly skill?: WebSelectedSkill;
  readonly placeholder?: string;
  /** A new chat's model id or `mode:<mode>`, preferred over the user's default. */
  readonly initialModel?: string;
  /** What a new chat starts with besides its message. */
  readonly startOptions?: ChatStartOptions;
}

// The composer's entrance (a 200 ms delay plus a 700 ms lift) must finish
// before the tour measures a target inside it.
const COMPOSER_SETTLE_MS = 900;

function TourTarget({
  name,
  settles = true,
  children,
}: Readonly<{ name: TourTargetName; settles?: boolean; children: ReactNode }>) {
  return (
    <OnboardingTourTarget
      name={name}
      settleMs={settles ? COMPOSER_SETTLE_MS : undefined}
    >
      {children}
    </OnboardingTourTarget>
  );
}

/**
 * Web's composer of the surrounding thread scope, a new chat's or an
 * existing chat's: the shared composer parts with the knowledge base and
 * integration menus, the selected skill and the onboarding tour's targets.
 */
export function WebComposer({
  knowledgeBases,
  integrations,
  skill,
  placeholder,
  initialModel,
  startOptions,
}: WebComposerProps) {
  return (
    <Composer.Root
      skillId={skill?.id}
      initialModel={initialModel}
      startOptions={startOptions}
    >
      <TourTarget name={TOUR_TARGET.chatComposer}>
        <Composer.Frame>
          <Composer.Attachments
            knowledgeBases={knowledgeBases}
            integrations={integrations}
          />
          <Composer.Input placeholder={placeholder} />
          <Composer.Toolbar>
            <Composer.ToolbarGroup>
              <TourTarget name={TOUR_TARGET.chatUpload}>
                <Composer.AddAttachment>
                  <ResourceMenus
                    knowledgeBases={knowledgeBases}
                    integrations={integrations}
                  />
                </Composer.AddAttachment>
              </TourTarget>
              <TourTarget name={TOUR_TARGET.anonymousMode}>
                <Composer.Anonymous />
              </TourTarget>
              {skill && (
                <SkillBadge skillName={skill.name} onRemove={skill.clear} />
              )}
            </Composer.ToolbarGroup>
            <ToolbarEnd />
          </Composer.Toolbar>
        </Composer.Frame>
      </TourTarget>
    </Composer.Root>
  );
}

function ToolbarEnd() {
  return (
    <Composer.ToolbarEnd>
      <div className="min-w-0">
        <TourTarget name={TOUR_TARGET.modelSelector} settles={false}>
          <Composer.ModelPicker />
        </TourTarget>
      </div>
      <Composer.ToolbarGroup>
        <VoiceControl />
        <SendControl />
      </Composer.ToolbarGroup>
    </Composer.ToolbarEnd>
  );
}

function ResourceMenus({
  knowledgeBases,
  integrations,
}: Pick<WebComposerProps, 'knowledgeBases' | 'integrations'>) {
  return (
    <>
      <KnowledgeBasesMenuAction
        items={knowledgeBases.items}
        status={knowledgeBases.status}
        attachedIds={knowledgeBases.attached.map(({ id }) => id)}
        onSelect={knowledgeBases.attach}
        onCreate={knowledgeBases.create}
      />
      <IntegrationsMenuAction
        items={integrations.items}
        status={integrations.status}
        attachedIds={integrations.attached.map(({ id }) => id)}
        onSelect={integrations.attach}
      />
    </>
  );
}

/** The tour's handle only exists while the session has voice input. */
function VoiceControl() {
  const { voice } = useComposerEnvironment();
  if (!voice) return null;
  return (
    <TourTarget name={TOUR_TARGET.voiceInput}>
      <Composer.Voice />
    </TourTarget>
  );
}

function useComposerBusy() {
  const composer = useComposer();
  const thread = useThread();
  if (composer.kind === 'new') return composer.busy;
  return (
    composer.isSubmitting || (thread.kind === 'thread' && thread.isStreaming)
  );
}

/** The tour points at Send, not at the Stop that replaces it while sending. */
function SendControl() {
  if (useComposerBusy()) return <Composer.Send />;
  return (
    <TourTarget name={TOUR_TARGET.sendMessage}>
      <Composer.Send />
    </TourTarget>
  );
}
