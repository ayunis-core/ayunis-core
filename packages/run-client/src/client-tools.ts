export interface ClientToolCall {
  readonly id: string;
  readonly name: string;
  readonly params: Record<string, unknown>;
}
export type ClientToolExecutor<Context, Outcome> = (
  call: ClientToolCall,
  context: Context,
) => Promise<Outcome>;
export interface ClientToolRegistration<Context, Outcome> {
  readonly execute?: ClientToolExecutor<Context, Outcome>;
}
