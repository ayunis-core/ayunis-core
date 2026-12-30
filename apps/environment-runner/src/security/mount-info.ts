import { isWithin } from '@/paths';
export interface MountEntry {
  readonly mountPoint: string;
  readonly readOnly: boolean;
}

/** Parses `/proc/self/mountinfo` (proc(5)). */
export function parseMountInfo(text: string): MountEntry[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const fields = line.split(' ');
      const options = (fields[5] ?? '').split(',');
      return {
        mountPoint: unescapeMountPath(fields[4] ?? ''),
        readOnly: options.includes('ro'),
      };
    });
}

/** mountinfo escapes space, tab, newline and backslash as octal. */
function unescapeMountPath(value: string): string {
  return value.replace(/\\([0-7]{3})/g, (_, octal: string) =>
    String.fromCharCode(parseInt(octal, 8)),
  );
}

/**
 * The mount points that make something below `directory` writable: the
 * mount containing `directory` and every mount inside it, unless read-only.
 * When several mounts share a mount point, the one listed last is visible.
 */
export function writableMountsUnder(
  directory: string,
  mounts: readonly MountEntry[],
): string[] {
  let containing: MountEntry | undefined;
  const visibleInside = new Map<string, MountEntry>();
  for (const mount of mounts) {
    if (isWithin(mount.mountPoint, directory)) {
      if (
        containing === undefined ||
        mount.mountPoint.length >= containing.mountPoint.length
      ) {
        containing = mount;
      }
    } else if (isWithin(directory, mount.mountPoint)) {
      visibleInside.set(mount.mountPoint, mount);
    }
  }
  return [
    ...(containing === undefined ? [] : [containing]),
    ...visibleInside.values(),
  ]
    .filter((mount) => !mount.readOnly)
    .map((mount) => mount.mountPoint);
}
