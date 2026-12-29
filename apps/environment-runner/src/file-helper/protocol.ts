/** Starts the runner's entry point as the file helper instead of the runner. */
export const FILE_HELPER_ARGUMENT = '--file-helper';

type PathOperation = 'realpath' | 'stat' | 'readFile' | 'mkdir';

export type FileHelperRequest =
  | { readonly id: number; readonly op: PathOperation; readonly path: string }
  | {
      readonly id: number;
      readonly op: 'writeFile';
      readonly path: string;
      readonly data: Uint8Array;
    }
  | { readonly id: number; readonly op: 'openStream'; readonly path: string }
  | {
      readonly id: number;
      readonly op: 'nextChunk' | 'closeStream';
      readonly stream: number;
    };

export interface FileHelperError {
  readonly message: string;
  readonly code?: string;
}

export type FileHelperResponse =
  | { readonly id: number; readonly ok: true; readonly value: unknown }
  | {
      readonly id: number;
      readonly ok: false;
      readonly error: FileHelperError;
    };
