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
  // Worksheet edits: lookup by name, rename, column widths and display text.
  const excelColumnWidths = new Map();
  state.getExcelColumnWidth = (worksheetName, columnIndex) =>
    excelColumnWidths.get(worksheetName + '!' + columnIndex) ?? 48;
  const withColumnFormat = (sheetId, range) => {
    if (range.__editable) return range;
    range.__editable = true;
    Object.defineProperty(range, 'text', {
      configurable: true,
      get: () => (range.values ?? []).map((row) =>
        row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))),
      ),
    });
    range.format.load = () => {};
    Object.defineProperty(range.format, 'columnWidth', {
      get: () => excelColumnWidths.get(sheetId + '!' + range.columnIndex) ?? 48,
      set: (width) => {
        for (let c = range.columnIndex; c < range.columnIndex + range.columnCount; c += 1)
          excelColumnWidths.set(sheetId + '!' + c, width);
        state.calls.push({
          method: 'excel.range.columnWidth.set',
          args: [sheetId, range.address, width],
        });
      },
    });
    return range;
  };
  const editableWorksheet = (name) => {
    const known = [excelWorksheet?.name, ...excelWorksheetNames]
      .filter(Boolean)
      .find((candidate) => candidate.toLowerCase() === name.toLowerCase());
    if (!known) return { isNullObject: true, load: () => {} };
    const worksheet = excelWorksheets.getItem(known);
    if (worksheet.__editable) return worksheet;
    worksheet.__editable = true;
    worksheet.isNullObject = false;
    worksheet.id ??= known;
    worksheet.visibility ??= 'Visible';
    let currentName = known;
    Object.defineProperty(worksheet, 'name', {
      configurable: true,
      get: () => currentName,
      set: (next) => {
        state.calls.push({ method: 'excel.worksheet.name.set', args: [currentName, next] });
        const index = excelWorksheetNames.indexOf(currentName);
        if (index >= 0) excelWorksheetNames[index] = next;
        currentName = next;
      },
    });
    worksheet.getUsedRangeOrNullObject = () =>
      known === selectedRange?.worksheetName
        ? { isNullObject: false, address: selectedRange.address, load: () => {} }
        : { isNullObject: true, load: () => {} };
    const { getRange, getRangeByIndexes } = worksheet;
    worksheet.getRange = (address) =>
      withColumnFormat(known, getRange(
        address.replace(/^([A-Z]+):([A-Z]+)$/, (_, first, last) => first + '1:' + last + '1'),
      ));
    worksheet.getRangeByIndexes = (...args) =>
      withColumnFormat(known, getRangeByIndexes(...args));
    return worksheet;
  };
`;
