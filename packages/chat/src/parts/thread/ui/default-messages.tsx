import * as Actions from './message-actions';
import * as Message from './message-parts';

/** A prompt as the chat shows it: a bubble with its images, copy and edit. */
export function UserMessage() {
  return (
    <Message.Root>
      <div
        className="max-w-2xl min-w-0 space-y-2 overflow-hidden rounded-2xl bg-muted py-2.5 px-4"
        data-testid="user-message"
      >
        <Message.Attachments />
        <Message.Content />
      </div>
      <Actions.Root>
        <Actions.Copy />
        <Actions.Edit />
      </Actions.Root>
    </Message.Root>
  );
}

/** An answer as the chat shows it: its timeline, copy, read aloud and regenerate. */
export function AssistantMessage() {
  return (
    <Message.Root>
      <Message.Content />
      <Actions.Root>
        <Actions.Copy />
        <Actions.ReadAloud />
        <Actions.Regenerate />
      </Actions.Root>
    </Message.Root>
  );
}

/** A reminder sent to an unattended routine run, as a notice. */
export function SystemMessage() {
  return (
    <Message.Root>
      <Message.Content />
    </Message.Root>
  );
}
