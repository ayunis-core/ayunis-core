import { FatalError } from './fatal-error';
import { FILE_HELPER_ARGUMENT } from './file-helper/protocol';
import { runFileHelper } from './file-helper/serve';
import { createLogger } from './log';
import { runRunner } from './runner';

function startRunner(): void {
  const logger = createLogger();
  const shutdown = new AbortController();

  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      logger.info(`Received ${signal}; disconnecting.`);
      shutdown.abort();
    });
  }

  // Files created by the tools and by commands stay changeable for both the
  // runner user and the command user, which share the workspace group.
  // Private files are created with explicit modes.
  // eslint-disable-next-line sonarjs/file-permissions
  process.umask(0o002);

  runRunner({ env: process.env, logger, signal: shutdown.signal }).then(
    () => {
      logger.info('Stopped.');
      process.exit(0);
    },
    (error: unknown) => {
      if (error instanceof FatalError) {
        logger.error(error.message);
      } else {
        logger.error(
          `Unexpected error: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
        );
      }
      logger.error('The environment runner stopped.');
      process.exit(1);
    },
  );
}

if (process.argv[2] === FILE_HELPER_ARGUMENT) {
  runFileHelper(process.argv.slice(3));
} else {
  startRunner();
}
