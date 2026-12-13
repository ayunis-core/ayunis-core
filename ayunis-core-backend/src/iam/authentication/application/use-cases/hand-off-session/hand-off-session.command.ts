import type { SessionClient } from 'src/common/context/session-client';

export class HandOffSessionCommand {
  constructor(
    public readonly refreshToken: string,
    public readonly client: SessionClient,
  ) {}
}
