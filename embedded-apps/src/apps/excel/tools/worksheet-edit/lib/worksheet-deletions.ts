/**
 * Worksheets deleted while the pane is open. A review is bound to a
 * worksheet's ID, but Excel for Mac can give a new worksheet the ID of a
 * deleted one, so a reviewed ID that was deleted no longer names it.
 */
export interface WorksheetDeletions {
  /**
   * Registers the listener once and syncs it; a failed registration throws,
   * so that Review fails and the next one tries again.
   */
  watch(context: Excel.RequestContext): Promise<void>;
  includes(worksheetId: string): boolean;
}

export function createWorksheetDeletions(): WorksheetDeletions {
  const deleted = new Set<string>();
  let watching = false;
  return {
    async watch(context) {
      if (watching) return;
      context.workbook.worksheets.onDeleted.add((event) => {
        deleted.add(event.worksheetId);
        return Promise.resolve();
      });
      await context.sync();
      watching = true;
    },
    includes: (worksheetId) => deleted.has(worksheetId),
  };
}
