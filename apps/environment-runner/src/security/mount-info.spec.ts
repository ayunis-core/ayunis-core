import { describe, expect, it } from 'vitest';

import { parseMountInfo, writableMountsUnder } from './mount-info';

const MOUNTINFO = [
  '600 500 0:50 / / rw,relatime master:1 - overlay overlay rw,lowerdir=/l',
  '610 600 0:51 /srv/ratsprotokolle /workspace ro,relatime - ext4 /dev/sda1 rw',
  '611 600 0:52 / /var/lib/environment-runner rw,relatime - ext4 /dev/sda1 rw',
  '612 610 0:53 /srv/scratch /workspace/scratch\\040dir rw,relatime - ext4 /dev/sda1 rw',
].join('\n');

describe('read-only working directory check', () => {
  it('accepts a working directory on a read-only mount', () => {
    const mounts = parseMountInfo(MOUNTINFO).slice(0, 3);

    expect(writableMountsUnder('/workspace/minutes', mounts)).toEqual([]);
  });

  it('finds a writable mount nested inside a read-only working directory', () => {
    expect(
      writableMountsUnder('/workspace', parseMountInfo(MOUNTINFO)),
    ).toEqual(['/workspace/scratch dir']);
  });

  it('finds a working directory that is not a mount of its own on a writable root', () => {
    expect(writableMountsUnder('/data', parseMountInfo(MOUNTINFO))).toEqual([
      '/',
    ]);
  });

  it('uses the mount listed last when several share a mount point', () => {
    const mounts = parseMountInfo(
      `${MOUNTINFO}\n700 600 0:60 / /workspace rw,relatime - tmpfs tmpfs rw`,
    );

    expect(writableMountsUnder('/workspace', mounts)).toContain('/workspace');
  });
});
