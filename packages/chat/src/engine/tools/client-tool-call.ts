export interface ToolCallRef {
  readonly id: string;
  readonly name: string;
}

export interface ClientToolCall {
  readonly id: string;
  readonly name: string;
  readonly params: Record<string, unknown>;
}

export type ClientToolExecutor<Context, Outcome> = (
  call: ClientToolCall,
  context: Context,
) => Promise<Outcome>;

/** What the engine needs of a client tool's registration: how to run it. */
export interface ClientToolExecution<Context, Outcome> {
  readonly execute?: ClientToolExecutor<Context, Outcome>;
}
