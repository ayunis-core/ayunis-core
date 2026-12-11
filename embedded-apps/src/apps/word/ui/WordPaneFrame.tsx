import type { CompactChatFrameProps } from '@/conversation/surface';
import { PaneFrame } from '@/ui/pane-frame';

export function WordPaneFrame(
  props: Pick<
    CompactChatFrameProps,
    | 'view'
    | 'error'
    | 'dismissError'
    | 'newChat'
    | 'showHistory'
    | 'signOut'
    | 'renderScreen'
  >,
) {
  return (
    <PaneFrame
      namespace="word"
      view={props.view}
      error={props.error}
      onDismissError={props.dismissError}
      onBackToStart={props.newChat}
      onHistory={props.showHistory}
      onSignOut={props.signOut}
    >
      <div
        className={
          props.view.kind === 'history'
            ? 'absolute inset-0 overflow-y-auto p-2'
            : 'absolute inset-0 isolate flex flex-col overflow-hidden'
        }
      >
        {props.renderScreen()}
      </div>
    </PaneFrame>
  );
}
