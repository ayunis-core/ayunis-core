import type {
  ChatConfig,
  ChatStartOrigin,
} from '#/shared/config/chat-config.ts';
import { TourTarget } from '#/shared/ui/tour-target.tsx';
import type { ChatStartOptions } from '#/engine/index.ts';
import {
  IntegrationsMenuAction,
  KnowledgeBasesMenuAction,
  SkillBadge,
} from '#/widgets/composer/index.ts';
import { Composer, useComposerScope } from '#/parts/composer/index.ts';

export type ComposerConfig = Pick<
  ChatConfig,
  | 'acquireMicrophone'
  | 'layout'
  | 'skills'
  | 'knowledgeBases'
  | 'integrations'
  | 'tourTargets'
>;

export interface NewChatContext {
  readonly workspaceId?: string;
  readonly origin?: ChatStartOrigin;
}

/** What a new chat starts with besides its message: what the surface attached. */
export function startOptionsFrom(
  config: Pick<ChatConfig, 'knowledgeBases' | 'integrations'>,
  { workspaceId, origin }: NewChatContext,
): ChatStartOptions {
  return {
    thread: { workspaceId, origin },
    knowledgeBases: config.knowledgeBases?.attached ?? [],
    integrations: config.integrations?.attached ?? [],
  };
}

interface ConfiguredComposerProps {
  readonly config: ComposerConfig;
  readonly placeholder?: string;
  readonly initialModel?: string;
  readonly startOptions?: ChatStartOptions;
}

/** The chat's composer from the parts, with the controls the config passes. */
export function ConfiguredComposer({
  config,
  placeholder,
  initialModel,
  startOptions,
}: ConfiguredComposerProps) {
  const { tourTargets } = config;
  return (
    <Composer.Root
      skillId={config.skills?.selected?.id}
      initialModel={initialModel}
      startOptions={startOptions}
    >
      <TourTarget name={tourTargets?.composer} settles>
        <Composer.Frame>
          <Composer.Attachments
            knowledgeBases={config.knowledgeBases}
            integrations={config.integrations}
          />
          <Composer.Input placeholder={placeholder} />
          <Composer.Toolbar>
            <Composer.ToolbarGroup>
              <TourTarget name={tourTargets?.upload} settles>
                <Composer.AddAttachment>
                  {(config.knowledgeBases || config.integrations) && (
                    <ResourceMenus config={config} />
                  )}
                </Composer.AddAttachment>
              </TourTarget>
              <TourTarget name={tourTargets?.anonymous} settles>
                <Composer.Anonymous />
              </TourTarget>
              <SelectedSkill config={config} />
            </Composer.ToolbarGroup>
            <ToolbarEnd config={config} />
          </Composer.Toolbar>
        </Composer.Frame>
      </TourTarget>
    </Composer.Root>
  );
}

function ToolbarEnd({ config }: Readonly<{ config: ComposerConfig }>) {
  return (
    <Composer.ToolbarEnd>
      <div className="min-w-0">
        <TourTarget name={config.tourTargets?.model}>
          <Composer.ModelPicker
            modelList={config.layout === 'narrow' ? 'submenu' : 'responsive'}
          />
        </TourTarget>
      </div>
      <Composer.ToolbarGroup>
        <VoiceControl config={config} />
        <SendControl config={config} />
      </Composer.ToolbarGroup>
    </Composer.ToolbarEnd>
  );
}

function ResourceMenus({
  config: { knowledgeBases, integrations },
}: Readonly<{ config: ComposerConfig }>) {
  return (
    <>
      {knowledgeBases && (
        <KnowledgeBasesMenuAction
          items={knowledgeBases.items}
          status={knowledgeBases.status}
          attachedIds={knowledgeBases.attached.map(({ id }) => id)}
          onSelect={knowledgeBases.attach}
          onCreate={knowledgeBases.create}
        />
      )}
      {integrations && (
        <IntegrationsMenuAction
          items={integrations.items}
          status={integrations.status}
          attachedIds={integrations.attached.map(({ id }) => id)}
          onSelect={integrations.attach}
        />
      )}
    </>
  );
}

function SelectedSkill({ config }: Readonly<{ config: ComposerConfig }>) {
  const selected = config.skills?.selected;
  if (!selected || !config.skills) return null;
  return (
    <SkillBadge skillName={selected.name} onRemove={config.skills.clear} />
  );
}

function VoiceControl({ config }: Readonly<{ config: ComposerConfig }>) {
  const { features } = useComposerScope();
  if (!features.voice) return null;
  return (
    <TourTarget name={config.tourTargets?.voice} settles>
      <Composer.Voice acquireMicrophone={config.acquireMicrophone} />
    </TourTarget>
  );
}

/** The tour points at Send, not at the Stop that replaces it while sending. */
function SendControl({ config }: Readonly<{ config: ComposerConfig }>) {
  const { state } = useComposerScope();
  if (state !== 'idle') return <Composer.Send />;
  return (
    <TourTarget name={config.tourTargets?.send} settles>
      <Composer.Send />
    </TourTarget>
  );
}
