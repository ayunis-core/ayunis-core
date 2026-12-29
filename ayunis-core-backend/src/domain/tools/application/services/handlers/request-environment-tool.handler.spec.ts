import type { UUID } from 'crypto';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { ThreadHasOtherEnvironmentError } from 'src/domain/threads/application/threads.errors';
import type { AttachEnvironmentToThreadCommand } from 'src/domain/threads/application/use-cases/attach-environment-to-thread/attach-environment-to-thread.command';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import {
  requestableEnvironmentKey,
  RequestEnvironmentTool,
} from 'src/domain/tools/domain/tools/request-environment-tool.entity';
import { RequestEnvironmentToolHandler } from './request-environment-tool.handler';

const ORG_ID = '11111111-1111-4111-8111-111111111111' as UUID;
const THREAD_ID = '22222222-2222-4222-8222-222222222222' as UUID;
const RATSPROTOKOLLE = new Environment({
  id: 'aaaaaaaa-0000-4000-8000-000000000001',
  orgId: ORG_ID,
  name: 'Ratsprotokolle',
});
const BAUAKTEN = new Environment({
  id: 'bbbbbbbb-0000-4000-8000-000000000002',
  orgId: ORG_ID,
  name: 'Bauakten',
});

const keyOf = (environment: Environment) =>
  requestableEnvironmentKey(environment.name, environment.id);

/** The tool as the run that continues after the decision offers it. */
const offered = new RequestEnvironmentTool(
  new Map([
    [keyOf(RATSPROTOKOLLE), RATSPROTOKOLLE.id],
    [keyOf(BAUAKTEN), BAUAKTEN.id],
  ]),
);

function setup(
  accessibleNow: EnvironmentWithStatus[],
  attach: (command: AttachEnvironmentToThreadCommand) => Promise<void> = () =>
    Promise.resolve(),
) {
  const attached: AttachEnvironmentToThreadCommand[] = [];
  const handler = new RequestEnvironmentToolHandler(
    { execute: () => Promise.resolve(accessibleNow) } as never,
    {
      execute: (command: AttachEnvironmentToThreadCommand) => {
        attached.push(command);
        return attach(command);
      },
    } as never,
  );
  const request = (key: string, tool = offered) =>
    handler.execute({
      tool,
      input: { name: key },
      context: { orgId: ORG_ID, threadId: THREAD_ID },
    });
  return { request, attached };
}

describe('RequestEnvironmentToolHandler', () => {
  it('attaches the confirmed environment to the chat', async () => {
    const { request, attached } = setup([
      { environment: RATSPROTOKOLLE, online: true },
    ]);

    await expect(request(keyOf(RATSPROTOKOLLE))).resolves.toContain(
      '"Ratsprotokolle" is now attached',
    );
    expect(attached).toEqual([
      { threadId: THREAD_ID, environmentId: RATSPROTOKOLLE.id },
    ]);
  });

  it('refuses an environment the user lost access to while the call waited, attaching nothing', async () => {
    const { request, attached } = setup([
      { environment: BAUAKTEN, online: true },
    ]);

    await expect(request(keyOf(RATSPROTOKOLLE))).rejects.toThrow(
      'not available to the user',
    );
    expect(attached).toEqual([]);
  });

  it('refuses an environment that went offline while the call waited, attaching nothing', async () => {
    const { request, attached } = setup([
      { environment: RATSPROTOKOLLE, online: false },
    ]);

    await expect(request(keyOf(RATSPROTOKOLLE))).rejects.toThrow('is offline');
    expect(attached).toEqual([]);
  });

  it('refuses a name the run did not offer', async () => {
    const { request, attached } = setup([
      { environment: RATSPROTOKOLLE, online: true },
    ]);

    await expect(request('Personalakten')).rejects.toBeInstanceOf(
      ToolExecutionFailedError,
    );
    expect(attached).toEqual([]);
  });

  it('refuses a confirmed call when its environment was renamed and another one took the name, attaching neither', async () => {
    const successor = new Environment({
      id: 'cccccccc-0000-4000-8000-000000000003',
      orgId: ORG_ID,
      name: RATSPROTOKOLLE.name,
    });
    const { request, attached } = setup([
      { environment: successor, online: true },
    ]);
    const offeredNow = new RequestEnvironmentTool(
      new Map([[keyOf(successor), successor.id]]),
    );

    await expect(
      request(keyOf(RATSPROTOKOLLE), offeredNow),
    ).rejects.toBeInstanceOf(ToolExecutionFailedError);
    expect(attached).toEqual([]);
  });

  it('tells the model that a chat uses only one environment', async () => {
    const { request } = setup([{ environment: BAUAKTEN, online: true }], () =>
      Promise.reject(new ThreadHasOtherEnvironmentError(THREAD_ID)),
    );

    await expect(request(keyOf(BAUAKTEN))).rejects.toMatchObject({
      exposeToLLM: true,
      message: expect.stringContaining(
        'already uses another remote environment',
      ),
    });
  });
});
