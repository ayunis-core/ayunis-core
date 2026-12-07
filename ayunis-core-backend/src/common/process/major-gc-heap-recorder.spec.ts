import { getHeapStatistics, setFlagsFromString } from 'v8';
import { runInNewContext } from 'vm';
import { createLoggerMock } from 'src/common/testing/logger.mock';
import { MajorGcHeapRecorder } from './major-gc-heap-recorder';

const MB = 1024 * 1024;

const collection = (
  gcType: string,
  beforeMb: number,
  afterMb: number,
  costMicroseconds = 1_000,
) => ({
  gcType,
  cost: costMicroseconds,
  beforeGC: { heapStatistics: { usedHeapSize: beforeMb * MB } },
  afterGC: { heapStatistics: { usedHeapSize: afterMb * MB } },
});
const major = (beforeMb: number, afterMb: number, costMicroseconds?: number) =>
  collection('MarkSweepCompact', beforeMb, afterMb, costMicroseconds);
const minor = (beforeMb: number, afterMb: number) =>
  collection('Scavenge', beforeMb, afterMb);

describe('MajorGcHeapRecorder', () => {
  const logger = createLoggerMock();
  let recorder: MajorGcHeapRecorder;

  beforeEach(() => {
    logger.log.mockClear();
    recorder = new MajorGcHeapRecorder();
  });

  it('logs the heap V8 measured right after a major collection, the heap before it and the pause', () => {
    recorder.record([major(1300, 420, 12_400)]);

    expect(logger.log).toHaveBeenCalledTimes(1);
    expect(logger.log).toHaveBeenCalledWith(
      {
        heapUsedAfterBytes: 420 * MB,
        heapUsedPeakBytes: 1300 * MB,
        durationMs: 12,
      },
      'Major GC completed',
    );
  });

  it('stays silent for collections that are not major', () => {
    recorder.record([
      minor(500, 480),
      collection('MinorMarkSweep', 500, 480),
      collection('IncrementalMarking', 500, 500),
      collection('ProcessWeakCallbacks', 500, 500),
    ]);

    expect(logger.log).not.toHaveBeenCalled();
  });

  it('reports as peak the highest heap before any collection since the previous major one', () => {
    recorder.record([minor(900, 880), minor(1350, 1320), major(1300, 420)]);

    expect(logger.log).toHaveBeenCalledWith(
      expect.objectContaining({ heapUsedPeakBytes: 1350 * MB }),
      'Major GC completed',
    );
  });

  it('keeps the peak across batches until the next major collection', () => {
    recorder.record([minor(1350, 1320)]);
    recorder.record([minor(1000, 980)]);

    recorder.record([major(1300, 420)]);

    expect(logger.log).toHaveBeenCalledWith(
      expect.objectContaining({ heapUsedPeakBytes: 1350 * MB }),
      'Major GC completed',
    );
  });

  it('starts the next peak from the heap left after the collection', () => {
    recorder.record([major(1300, 420), minor(700, 650), major(690, 450)]);

    expect(logger.log).toHaveBeenCalledTimes(2);
    expect(logger.log).toHaveBeenLastCalledWith(
      expect.objectContaining({
        heapUsedAfterBytes: 450 * MB,
        heapUsedPeakBytes: 700 * MB,
      }),
      'Major GC completed',
    );
  });

  describe('against real collections of this process', () => {
    setFlagsFromString('--expose-gc');
    const collectGarbage = runInNewContext('gc') as () => void;
    let stop: () => void;

    beforeEach(() => {
      stop = recorder.start();
    });

    afterEach(() => stop());

    it('is not inflated by memory allocated after the collection', () => {
      collectGarbage();
      const usedRightAfter = getHeapStatistics().used_heap_size;
      const allocatedAfterwards = Array.from({ length: 32 }, (_, index) =>
        new Array<number>(131_072).fill(index),
      );

      recorder.flush();

      const [logged] = logger.log.mock.calls.at(-1) as [
        { heapUsedAfterBytes: number },
      ];
      expect(allocatedAfterwards).toHaveLength(32);
      expect(
        getHeapStatistics().used_heap_size - usedRightAfter,
      ).toBeGreaterThan(24 * MB);
      expect(Math.abs(logged.heapUsedAfterBytes - usedRightAfter)).toBeLessThan(
        4 * MB,
      );
    });

    it('logs each real collection once across flushes', () => {
      collectGarbage();
      recorder.flush();
      const afterFirstFlush = logger.log.mock.calls.length;
      recorder.flush();
      const afterIdleFlush = logger.log.mock.calls.length;
      collectGarbage();
      recorder.flush();

      expect(afterFirstFlush).toBeGreaterThanOrEqual(1);
      expect(afterIdleFlush).toBe(afterFirstFlush);
      expect(logger.log.mock.calls.length).toBeGreaterThan(afterIdleFlush);
    });

    it('keeps a failing log call inside the recorder', () => {
      logger.log.mockImplementationOnce(() => {
        throw new Error('logger closed');
      });
      collectGarbage();

      expect(() => recorder.flush()).not.toThrow();
    });
  });
});
