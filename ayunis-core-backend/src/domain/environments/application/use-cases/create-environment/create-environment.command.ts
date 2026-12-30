export class CreateEnvironmentCommand {
  constructor(
    public readonly name: string,
    public readonly description: string | null,
    public readonly instructions: string | null,
  ) {}
}
