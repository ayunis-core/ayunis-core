export class ImproveRoutinePromptCommand {
  public readonly name?: string;
  public readonly language?: 'en' | 'de';
  public readonly prompt: string;

  constructor(params: {
    name?: string;
    language?: 'en' | 'de';
    prompt: string;
  }) {
    this.name = params.name;
    this.language = params.language;
    this.prompt = params.prompt;
  }
}
