/**
 * A condition the runner can't recover from by retrying: invalid host
 * configuration, an unsafe setup, or Core refusing the runner. The runner
 * logs the message and exits, so it must tell the host's IT what to do.
 */
export class FatalError extends Error {
  override readonly name = 'FatalError';
}
