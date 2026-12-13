export class CompleteMcpOAuthCommand {
  public readonly state: string;
  public readonly code?: string;
  public readonly iss?: string;
  public readonly error?: string;

  constructor(params: {
    state: string;
    code?: string;
    iss?: string;
    error?: string;
  }) {
    this.state = params.state;
    this.code = params.code;
    this.iss = params.iss;
    this.error = params.error;
  }
}
