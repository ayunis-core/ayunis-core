/**
 * Core answers a long poll after at most this long, with an empty batch when
 * nothing is queued. It stays well under nginx's default 60 s read timeout.
 */
export const LONG_POLL_MAX_HOLD_MS = 25_000;

/**
 * The long poll is the runner's heartbeat: the runner keeps one poll open at
 * all times and aborts it when Core has not answered within this time, which
 * detects connections a proxy dropped without closing them.
 */
export const POLL_REQUEST_TIMEOUT_MS = 35_000;

/** A runner is online while a poll is open or for this long after one ended. */
export const ONLINE_WINDOW_MS = 60_000;

export interface ReconnectBackoff {
  initialDelayMs: number;
  maxDelayMs: number;
  multiplier: number;
  /** Fraction of the delay that is randomised in both directions. */
  jitter: number;
}

/**
 * The maximum stays below {@link ONLINE_WINDOW_MS} so a runner that recovers
 * from a short Core outage reconnects before it is shown as offline.
 */
export const RECONNECT_BACKOFF: ReconnectBackoff = {
  initialDelayMs: 1_000,
  maxDelayMs: 30_000,
  multiplier: 2,
  jitter: 0.2,
};

/** Delay before retry number `attempt` (0-based) after a failed request. */
export function reconnectDelayMs(
  attempt: number,
  backoff: ReconnectBackoff = RECONNECT_BACKOFF,
  random: () => number = Math.random,
): number {
  const base = Math.min(
    backoff.maxDelayMs,
    backoff.initialDelayMs * backoff.multiplier ** Math.max(0, attempt),
  );
  const spread = base * backoff.jitter * (random() * 2 - 1);
  return Math.round(Math.min(backoff.maxDelayMs, base + spread));
}

export interface RunnerLiveness {
  pollOpen: boolean;
  /** Epoch milliseconds, or null before the first poll ended. */
  lastPollEndedAt: number | null;
}

export function isRunnerOnline(
  liveness: RunnerLiveness,
  now: number = Date.now(),
): boolean {
  if (liveness.pollOpen) return true;
  if (liveness.lastPollEndedAt === null) return false;
  return now - liveness.lastPollEndedAt < ONLINE_WINDOW_MS;
}
