import { SourceCreator } from './source-creator.enum';

/** Users never see the sources the system created. */
export function isCitable(createdBy: SourceCreator): boolean {
  return createdBy !== SourceCreator.SYSTEM;
}
