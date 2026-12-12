export class CreateCreditRateCommand {
  constructor(
    public readonly name: string,
    public readonly creditsPerEuro: number,
  ) {}
}
