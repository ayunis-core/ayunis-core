import { useTranslation } from 'react-i18next';
import { History } from 'lucide-react';
import type { ChatCreatedThread } from '@ayunis/chat/engine';
import { NewChat, Notices } from '@ayunis/chat/ui';
import { Button } from '@ayunis/ui/components/button';
import { PaneComposer } from './chat-pane-composer';
import { PaneHeading } from './chat-pane-heading';
import { NEW_CHAT_DRAFT_KEY } from './chat-pane-navigation';

export interface NewChatViewProps {
  readonly testIdPrefix: string;
  /** A new revision starts the new chat over. */
  readonly revision: number;
  readonly greeting: string;
  readonly starterPrompts: readonly string[];
  readonly messageContext?: () => unknown;
  readonly onThreadCreated: (created: ChatCreatedThread) => void;
  readonly onHistory: () => void;
}

function NewChatHeading({ onHistory }: Readonly<{ onHistory: () => void }>) {
  const { t } = useTranslation('chat');
  return (
    <PaneHeading
      title={t('newChat.newChat')}
      actions={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('chat.chats')}
          data-testid="embedded-history"
          onClick={onHistory}
        >
          <History className="h-5 w-5" />
        </Button>
      }
    />
  );
}

/** The pane's one new chat: its heading, greeting, starters and composer. */
export function NewChatView(props: NewChatViewProps) {
  const { starterPrompts } = props;
  return (
    <main
      className="absolute inset-0 isolate flex flex-col overflow-hidden"
      data-testid={`${props.testIdPrefix}-new-chat`}
    >
      <div className="sticky top-0 z-10 mb-1.5 w-full shrink-0 bg-background px-3 pt-2">
        <NewChatHeading onHistory={props.onHistory} />
      </div>
      <NewChat.Root
        key={props.revision}
        layout="narrow"
        draftKey={NEW_CHAT_DRAFT_KEY}
        messageContext={props.messageContext}
        onThreadCreated={props.onThreadCreated}
      >
        <NewChat.Backdrop />
        <NewChat.Stage>
          <NewChat.Greeting title={props.greeting} />
          {starterPrompts.length > 0 && (
            <NewChat.Starters>
              {starterPrompts.map((prompt) => (
                <NewChat.Starter key={prompt} prompt={prompt}>
                  {prompt}
                </NewChat.Starter>
              ))}
            </NewChat.Starters>
          )}
          <NewChat.ComposerStack>
            <Notices.AcademyGate className="mb-2" />
            <PaneComposer />
          </NewChat.ComposerStack>
          <NewChat.Dock />
        </NewChat.Stage>
      </NewChat.Root>
    </main>
  );
}
