// Evaluated inside the Office host stub, which owns the workbook and call log.
export const officeExcelWriteSupport = `
  let pendingFormulaWrite = false;
  let failNextFormulaWrite = false;
  state.failNextExcelWrite = () => { failNextFormulaWrite = true; };
  state.getExcelFormulas = (worksheetName, address) =>
    excelRanges.get(worksheetName + '!' + address)?.formulas;

  const formulaAreas = (formulas, values, rowIndex, columnIndex) => {
    const items = formulas.flatMap((row, r) =>
      row.flatMap((cell, c) =>
        typeof cell === 'string' && cell.startsWith('=') && cell !== values[r]?.[c]
          ? [{ rowIndex: rowIndex + r, columnIndex: columnIndex + c, rowCount: 1, columnCount: 1 }]
          : [],
      ),
    );
    return { isNullObject: items.length === 0, areas: { items }, load: () => {} };
  };
  const decodeFormulaCell = (value) => {
    if (typeof value !== 'string') return value;
    if (value.startsWith("'")) return value.slice(1);
    return /^\\d+$/.test(value) ? Number(value) : value;
  };
  const applyFormulaPatch = (grid, patch) => {
    pendingFormulaWrite = true;
    return patch.map((row, r) =>
      row.map((cell, c) => cell === null ? grid[r]?.[c] : decodeFormulaCell(cell)),
    );
  };
  const syncFormulaWrites = () => {
    if (!pendingFormulaWrite) return;
    pendingFormulaWrite = false;
    if (!failNextFormulaWrite) return;
    failNextFormulaWrite = false;
    throw new Error('Simulated Excel write failure after mutation');
  };
`;
