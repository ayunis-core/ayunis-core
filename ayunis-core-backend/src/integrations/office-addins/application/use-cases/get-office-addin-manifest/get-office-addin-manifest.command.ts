export class GetOfficeAddinManifestCommand {
  readonly surface: string;

  constructor(params: { surface: string }) {
    this.surface = params.surface;
  }
}
