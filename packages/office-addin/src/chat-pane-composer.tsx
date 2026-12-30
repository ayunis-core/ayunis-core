import { useTranslation } from 'react-i18next';
import { Composer } from '@ayunis/chat/ui';
import { createOfficeMicrophoneAcquirer } from './microphone';

const acquireOfficeMicrophone = createOfficeMicrophoneAcquirer();

/**
 * The pane's composer. A narrow pane keeps the models under "More models",
 * and dictation asks Office for the microphone.
 */
export function PaneComposer() {
  const { t } = useTranslation('common');
  return (
    <Composer.Root>
      <Composer.Frame>
        <Composer.Attachments />
        <Composer.Input />
        <Composer.Toolbar>
          <Composer.ToolbarGroup>
            <Composer.AddAttachment />
            <Composer.Anonymous />
          </Composer.ToolbarGroup>
          <Composer.ToolbarEnd>
            <div className="min-w-0">
              <Composer.ModelPicker modelList="submenu" />
            </div>
            <Composer.ToolbarGroup>
              <Composer.Voice
                acquireMicrophone={(signal) =>
                  acquireOfficeMicrophone(signal, {
                    message: t('chatInput.microphoneReloadHint'),
                    label: t('chatInput.microphoneReload'),
                  })
                }
              />
              <Composer.Send />
            </Composer.ToolbarGroup>
          </Composer.ToolbarEnd>
        </Composer.Toolbar>
      </Composer.Frame>
    </Composer.Root>
  );
}
