export interface Logger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

/** One line per entry. Messages must never contain secrets. */
export function createLogger(
  write: (line: string) => void = (line) => process.stdout.write(line),
): Logger {
  const log = (level: string, message: string) => {
    write(`${new Date().toISOString()} ${level} ${message}\n`);
  };
  return {
    info: (message) => log('INFO ', message),
    warn: (message) => log('WARN ', message),
    error: (message) => log('ERROR', message),
  };
}

export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
