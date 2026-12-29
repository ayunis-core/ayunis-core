import { isWithin } from '@/paths';
export interface MountEntry {
  readonly mountPoint: string;
  readonly readOnly: boolean;
  /** The filesystem (`major:minor`) and its directory mounted here. */
  readonly device?: string;
  readonly root?: string;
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
        device: fields[2],
        root: unescapeMountPath(fields[3] ?? ''),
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

/**
 * Whether the mount that contains `target` is read-only and none of its files
 * are writable through another mount of the same filesystem (for example a
 * parent directory mounted read-write elsewhere). When several mounts share a
 * mount point, the one listed last is visible.
 */
export function isOnReadOnlyMount(
  target: string,
  mounts: readonly MountEntry[],
): boolean {
  let containing: MountEntry | undefined;
  for (const mount of mounts) {
    if (
      isWithin(mount.mountPoint, target) &&
      (containing === undefined ||
        mount.mountPoint.length >= containing.mountPoint.length)
    ) {
      containing = mount;
    }
  }
  if (!containing?.readOnly) return false;
  return !hasWritableAlias(containing, mounts);
}

function hasWritableAlias(
  mount: MountEntry,
  mounts: readonly MountEntry[],
): boolean {
  const { device, root } = mount;
  if (device === undefined || root === undefined) return false;
  return mounts.some(
    (other) =>
      !other.readOnly &&
      other.device === device &&
      other.root !== undefined &&
      (isWithin(other.root, root) || isWithin(root, other.root)),
  );
}
