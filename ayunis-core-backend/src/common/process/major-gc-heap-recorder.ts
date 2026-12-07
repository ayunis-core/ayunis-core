import { Logger } from '@nestjs/common';
import { GCProfiler } from 'v8';

const FLUSH_INTERVAL_MS = 5_000;
const MAJOR_COLLECTION = 'MarkSweepCompact';
const MICROSECONDS_PER_MILLISECOND = 1_000;

/** The part of a `GCProfiler` entry the recorder reads. */
interface Collection {
  gcType: string;
  /** Pause in microseconds. */
  cost: number;
  beforeGC: { heapStatistics: { usedHeapSize: number } };
  afterGC: { heapStatistics: { usedHeapSize: number } };
}

function startProfiler(): GCProfiler {
  const profiler = new GCProfiler();
  profiler.start();
  return profiler;
}

/**
 * Logs, for each major collection, the used heap V8 measured right after it
 * and the highest used heap since the previous one. AppSignal's
 * `nodejs_used_heap_size` is one reading a minute that includes garbage not
 * collected yet, so it cannot tell data that is still in use from garbage
 * waiting for the next major collection (AYC-2342).
 *
 * The figures come from V8's own before and after records. Reading the heap
 * from a `gc` performance observer instead would add whatever is allocated
 * until that callback runs. Lines appear up to one flush interval late.
 */
export class MajorGcHeapRecorder {
  private readonly logger = new Logger(MajorGcHeapRecorder.name);
  private profiler: GCProfiler | undefined;
  private peakBytes = 0;

  /** Returns a function that stops the recorder. */
  start(): () => void {
    this.profiler = startProfiler();
    const timer = setInterval(() => this.flush(), FLUSH_INTERVAL_MS).unref();

    return () => {
      clearInterval(timer);
      this.profiler?.stop();
      this.profiler = undefined;
    };
  }

  // Runs on a timer, outside any request: an error thrown here would be an
  // uncaught exception, and the crash handlers end the process on those.
  flush(): void {
    try {
      // The next profiler starts before the finished one stops, so no
      // collection falls between the two.
      const finished = this.profiler;
      this.profiler = startProfiler();
      this.record(finished?.stop().statistics ?? []);
    } catch {
      // Losing a batch is better than taking the process down.
    }
  }

  record(collections: Collection[]): void {
    for (const collection of collections) {
      // The used heap only shrinks in a collection, so its highest value
      // between two major ones is what some collection found on entry.
      this.peakBytes = Math.max(
        this.peakBytes,
        collection.beforeGC.heapStatistics.usedHeapSize,
      );
      if (collection.gcType !== MAJOR_COLLECTION) continue;

      const afterBytes = collection.afterGC.heapStatistics.usedHeapSize;
      this.logger.log(
        {
          heapUsedAfterBytes: afterBytes,
          heapUsedPeakBytes: this.peakBytes,
          durationMs: Math.round(
            collection.cost / MICROSECONDS_PER_MILLISECOND,
          ),
        },
        'Major GC completed',
      );
      this.peakBytes = afterBytes;
    }
  }
}

export function startMajorGcHeapRecorder(): void {
  new MajorGcHeapRecorder().start();
}
