import type { CompactChatFrameProps } from '@/bootstrap/compact-chat';
import { DefaultLayout } from '@/layouts/default-layout';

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
    <DefaultLayout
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
    </DefaultLayout>
  );
}
