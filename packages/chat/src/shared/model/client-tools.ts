import type { ClientToolExecution } from '#/engine/tools/client-tool-call.ts';
import type { ToolCardRegistration } from './tool-cards';

export type {
  ClientToolCall,
  ClientToolExecutor,
} from '#/engine/tools/client-tool-call.ts';

export interface ClientToolRegistration<
  Context,
  Outcome,
> extends ClientToolExecution<Context, Outcome> {
  readonly render?: ToolCardRegistration['render'];
}

export function createClientToolRegistry<Context, Outcome>(
  registrations: Readonly<
    Record<string, ClientToolRegistration<Context, Outcome>>
  >,
): ReadonlyMap<string, ClientToolRegistration<Context, Outcome>> {
  return new Map(Object.entries(registrations));
}
