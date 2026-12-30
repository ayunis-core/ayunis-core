export class AuthenticateEnvironmentRunnerCommand {
  /** The bearer credential, or undefined when the request carries none. */
  constructor(readonly credential: string | undefined) {}
}
