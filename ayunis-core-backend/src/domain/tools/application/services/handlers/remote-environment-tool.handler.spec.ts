import type { UUID } from 'crypto';
import {
  EnvironmentConnectionLostError,
  EnvironmentNotAccessibleError,
  EnvironmentOfflineError,
  EnvironmentToolCancelledError,
} from 'src/domain/environments/application/environments.errors';
import type { CallEnvironmentToolCommand } from 'src/domain/environments/application/use-cases/call-environment-tool/call-environment-tool.command';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { RemoteEnvironmentTool } from 'src/domain/tools/domain/tools/remote-environment-tool.entity';
import { RemoteEnvironmentToolHandler } from './remote-environment-tool.handler';

const ORG_ID = '11111111-1111-4111-8111-111111111111' as UUID;
const THREAD_ID = '22222222-2222-4222-8222-222222222222' as UUID;
const ENVIRONMENT_ID = 'aaaaaaaa-0000-4000-8000-000000000001' as UUID;

const read = new RemoteEnvironmentTool({
  environmentId: ENVIRONMENT_ID,
  environmentName: 'Ratsprotokolle',
  originalName: 'read',
  inputSchema: {
    type: 'object',
    properties: { path: { type: 'string' } },
    required: ['path'],
  },
});

function setup(
  call: (command: CallEnvironmentToolCommand) => Promise<unknown>,
) {
  const calls: CallEnvironmentToolCommand[] = [];
  const handler = new RemoteEnvironmentToolHandler({
    execute: (command: CallEnvironmentToolCommand) => {
      calls.push(command);
      return call(command);
    },
  } as never);
  const execute = (input: Record<string, unknown>, signal?: AbortSignal) =>
    handler.execute({
      tool: read,
      input,
      context: { orgId: ORG_ID, threadId: THREAD_ID, signal },
    });
  return { execute, calls };
}

/** The failure the model is told about, as the runs module words it. */
async function exposedFailure(promise: Promise<unknown>): Promise<string> {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ToolExecutionFailedError);
  expect((error as ToolExecutionFailedError).exposeToLLM).toBe(true);
  return (error as ToolExecutionFailedError).message;
}

describe(RemoteEnvironmentToolHandler.name, () => {
  it('calls the tool under the name the runner lists it with and returns its text', async () => {
    const { execute, calls } = setup(() =>
      Promise.resolve({ isError: false, text: 'Beschluss vom 12.03.2024' }),
    );

    await expect(execute({ path: 'beschluesse.md' })).resolves.toBe(
      'Beschluss vom 12.03.2024',
    );
    expect(calls[0]).toMatchObject({
      environmentId: ENVIRONMENT_ID,
      toolName: 'read',
      args: { path: 'beschluesse.md' },
    });
  });

  it.each([
    [
      'it is offline',
      new EnvironmentOfflineError(ENVIRONMENT_ID),
      'The remote environment "Ratsprotokolle" is offline',
    ],
    [
      'the connection drops during the call',
      new EnvironmentConnectionLostError(ENVIRONMENT_ID),
      'The connection to the remote environment "Ratsprotokolle" was lost during the call',
    ],
    [
      'the user lost access',
      new EnvironmentNotAccessibleError(ENVIRONMENT_ID),
      'The remote environment "Ratsprotokolle" is no longer available to the user',
    ],
  ])('tells the model clearly when %s', async (_label, error, message) => {
    const { execute } = setup(() => Promise.reject(error));

    expect(await exposedFailure(execute({ path: 'a.md' }))).toContain(message);
  });

  it('passes a refusal of the host on to the model as a failed call', async () => {
    const { execute } = setup(() =>
      Promise.resolve({ isError: true, text: 'The shell is off.' }),
    );

    expect(await exposedFailure(execute({ path: 'a.md' }))).toContain(
      'The shell is off.',
    );
  });

  it('rejects invalid arguments without calling the environment', async () => {
    const { execute, calls } = setup(() =>
      Promise.resolve({ isError: false, text: '' }),
    );

    await exposedFailure(execute({}));
    expect(calls).toEqual([]);
  });

  it('ends with the cancellation of a cancelled run, not a tool failure', async () => {
    const run = new AbortController();
    run.abort(new Error('cancelled by the user'));
    const { execute } = setup(() =>
      Promise.reject(new EnvironmentToolCancelledError(ENVIRONMENT_ID)),
    );

    await expect(execute({ path: 'a.md' }, run.signal)).rejects.toThrow(
      'cancelled by the user',
    );
  });
});
