/**
 * Legacy queue without a producer or consumer. BullMQ retains completed jobs
 * from v2.89.0 and earlier, so it stays registered for organisation deletion,
 * Bull Board and queue telemetry until it is drained in every environment.
 */
export const URL_CRAWL_QUEUE = 'url-crawl';
