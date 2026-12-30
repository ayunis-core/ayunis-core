import { useContext, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { messageText } from '#/shared/lib/markdown/message-text.ts';
import { MessageRequestContext } from '#/shared/model/message-request.ts';
import { WithoutControlsContext } from '#/shared/ui/markdown/without-controls-context.ts';
import { tickedAndOpen } from './checklist-state';
import { useTaskScope } from './task-scope';
import type { VisualProps } from './visual-element';

export function VisualButtons({ children }: VisualProps<'visual-buttons'>) {
  return <div className="mt-4 mb-2 flex flex-wrap gap-2">{children}</div>;
}

export function VisualButton({ children }: VisualProps<'visual-button'>) {
  const { t } = useTranslation('chat');
  const { canSend, send } = useContext(MessageRequestContext);
  const scope = useTaskScope();
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    const { ticked, open } = tickedAndOpen(scope?.element.current);
    send(
      [
        messageText(event.currentTarget),
        ...(ticked.length > 0
          ? [`${t('chat.visuals.ticked')} ${ticked.join(', ')}`]
          : []),
        ...(open.length > 0
          ? [`${t('chat.visuals.open')} ${open.join(', ')}`]
          : []),
      ].join('\n\n'),
    );
  };
  return (
    <Button
      {...NOT_CONTENT}
      type="button"
      variant="outline"
      size="multiline"
      disabled={!canSend}
      onClick={handleClick}
      className="border border-border"
      data-testid="visual-button"
    >
      <WithoutControlsContext.Provider value={true}>
        <span className="min-w-0">{children}</span>
      </WithoutControlsContext.Provider>
    </Button>
  );
}
