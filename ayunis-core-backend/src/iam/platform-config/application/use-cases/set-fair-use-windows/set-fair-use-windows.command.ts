import type { FairUseWindows } from 'src/iam/platform-config/domain/fair-use-windows';

export class SetFairUseWindowsCommand {
  readonly windows: FairUseWindows;

  constructor(params: { windows: FairUseWindows }) {
    this.windows = params.windows;
  }
}
