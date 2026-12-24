import type { ClientToolExecution } from '#/engine/index.ts';
import type { ToolCardRegistration } from './tool-cards';

/** A client tool's executor and, with `render`, the card its calls show as. */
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
