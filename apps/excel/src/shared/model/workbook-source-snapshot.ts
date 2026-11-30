const DEFAULT_SNAPSHOT_LIMIT = 20;

export type WorkbookSourceKind = "fixed" | "table" | "used_range";

export interface WorkbookSourceSnapshotInput {
  readonly kind: WorkbookSourceKind;
  readonly worksheetName: string;
  readonly address: string;
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly rowCount: number;
  readonly columnCount: number;
  readonly values: readonly (readonly unknown[])[];
  readonly formulas: readonly (readonly unknown[])[];
  readonly tableName?: string;
  readonly tableId?: string;
  readonly tableHeadersVisible?: boolean;
}

export interface WorkbookSourceSnapshot extends WorkbookSourceSnapshotInput {
  readonly id: string;
  readonly fingerprint: string;
}

export interface WorkbookSourceSnapshotRegistry {
  capture(snapshot: WorkbookSourceSnapshotInput): string;
  delete(id: string): void;
  get(id: string): WorkbookSourceSnapshot | undefined;
  clear(): void;
}

function cloneGrid(
  grid: readonly (readonly unknown[])[],
): readonly (readonly unknown[])[] {
  return grid.map((row) => [...row]);
}

export function workbookSourceFingerprint(
  values: readonly (readonly unknown[])[],
  formulas: readonly (readonly unknown[])[],
): string {
  return JSON.stringify({ values, formulas });
}

export function createWorkbookSourceSnapshotRegistry(
  idFactory: () => string = () => crypto.randomUUID(),
  limit = DEFAULT_SNAPSHOT_LIMIT,
): WorkbookSourceSnapshotRegistry {
  const snapshots = new Map<string, WorkbookSourceSnapshot>();
  return {
    capture(input) {
      const id = idFactory();
      const values = cloneGrid(input.values);
      const formulas = cloneGrid(input.formulas);
      snapshots.set(id, {
        ...input,
        id,
        values,
        formulas,
        fingerprint: workbookSourceFingerprint(values, formulas),
      });
      while (snapshots.size > limit) {
        const oldest = snapshots.keys().next().value;
        if (oldest) snapshots.delete(oldest);
      }
      return id;
    },
    delete(id) {
      snapshots.delete(id);
    },
    get(id) {
      return snapshots.get(id);
    },
    clear() {
      snapshots.clear();
    },
  };
}
