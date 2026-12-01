// Evaluated inside the Office host stub, which owns the workbook and call log.
export const officeExcelWriteSupport = `
  let pendingCellWrite = false;
  let failNextCellWrite = false;
  state.failNextExcelWrite = () => { failNextCellWrite = true; };
  state.getExcelFormulas = (worksheetName, address) =>
    excelRanges.get(worksheetName + '!' + address)?.formulas;

  let tableRange = excelRange;
  const namedTable = selectedRange?.tableName && {
    id: 'named-table',
    name: selectedRange.tableName,
    showHeaders: true,
    load: () => {},
    getRange: () => tableRange,
    resize: (next) => {
      state.calls.push({ method: 'excel.table.resize', args: [next.address] });
      tableRange = next;
    },
  };
  const tableAt = (name, rowIndex, columnIndex, rowCount, columnCount) => {
    if (!namedTable || !tableRange || name !== selectedRange.worksheetName)
      return [];
    return rowIndex < tableRange.rowIndex + tableRange.rowCount &&
      tableRange.rowIndex < rowIndex + rowCount &&
      columnIndex < tableRange.columnIndex + tableRange.columnCount &&
      tableRange.columnIndex < columnIndex + columnCount
      ? [namedTable]
      : [];
  };

  const formulaAreas = (formulas, values, rowIndex, columnIndex) => {
    const items = formulas.flatMap((row, r) =>
      row.flatMap((cell, c) =>
        typeof cell === 'string' && cell.startsWith('=') && cell !== values[r]?.[c]
          ? [{ rowIndex: rowIndex + r, columnIndex: columnIndex + c, rowCount: 1, columnCount: 1 }]
          : [],
      ),
    );
    return {
      isNullObject: items.length === 0,
      areas: { items, load: () => {} },
      load: () => {},
    };
  };
  const decodeFormulaCell = (value) => {
    if (typeof value !== 'string') return value;
    if (value.startsWith("'")) return value.slice(1);
    return /^\\d+$/.test(value) ? Number(value) : value;
  };
  const applyCellPatch = (grid, patch) => {
    pendingCellWrite = true;
    return patch.map((row, r) =>
      row.map((cell, c) => cell === null ? grid[r]?.[c] : decodeFormulaCell(cell)),
    );
  };
  const syncCellWrites = () => {
    if (!pendingCellWrite) return;
    pendingCellWrite = false;
    if (!failNextCellWrite) return;
    failNextCellWrite = false;
    throw new Error('Simulated Excel write failure after mutation');
  };
`;
