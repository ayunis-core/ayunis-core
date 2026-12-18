import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ayunis/ui/components/table';
import type {
  SpreadsheetCell,
  SpreadsheetGrid,
} from '@ayunis/spreadsheet-format';
import { columnLetter } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/column-letter';
import type { SourceRangeTarget } from '@/features/excel-workbook/tools/spreadsheet-apply/model/apply-pipeline';

const CHANGES_PER_PAGE = 5;
const KEYS = 'spreadsheetProposal.transform.preview';

interface CellChange {
  readonly address: string;
  readonly value: SpreadsheetCell;
}

function ProposedValue({ value }: Readonly<{ value: SpreadsheetCell }>) {
  const { t } = useTranslation('excel');
  if (value === null || value === '') {
    return <span className="text-muted-foreground">{t(`${KEYS}.blank`)}</span>;
  }
  return (
    <span>
      {typeof value === 'boolean' ? String(value).toUpperCase() : value}
    </span>
  );
}

function ChangeTable({ cells }: Readonly<{ cells: readonly CellChange[] }>) {
  const { t } = useTranslation('excel');
  return (
    <div className="min-w-0 rounded-md border">
      <Table
        aria-label={t(`${KEYS}.proposedChanges`)}
        className="table-fixed text-xs"
      >
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="h-8 w-16">
              {t(`${KEYS}.cell`)}
            </TableHead>
            <TableHead scope="col" className="h-8">
              {t(`${KEYS}.value`)}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cells.map((cell) => (
            <TableRow key={cell.address}>
              <TableCell className="font-mono align-top">
                {cell.address}
              </TableCell>
              <TableCell className="whitespace-pre-wrap wrap-anywhere">
                <ProposedValue value={cell.value} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ChangePages({ cells }: Readonly<{ cells: readonly CellChange[] }>) {
  const { t } = useTranslation('excel');
  const [offset, setOffset] = useState(0);
  const end = Math.min(offset + CHANGES_PER_PAGE, cells.length);
  return (
    <>
      <ChangeTable cells={cells.slice(offset, end)} />
      {cells.length > CHANGES_PER_PAGE && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p aria-live="polite" className="text-xs text-muted-foreground">
            {t(`${KEYS}.page`, { start: offset + 1, end, total: cells.length })}
          </p>
          <div className="flex gap-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={offset === 0}
              onClick={() => setOffset(offset - CHANGES_PER_PAGE)}
            >
              {t(`${KEYS}.previous`)}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="excel-source-preview-next"
              disabled={end === cells.length}
              onClick={() => setOffset(end)}
            >
              {t(`${KEYS}.next`)}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function ChangeColumnPicker({
  columns,
  selectedIndex,
  onChange,
}: Readonly<{
  columns: readonly string[];
  selectedIndex: number;
  onChange: (index: number) => void;
}>) {
  const { t } = useTranslation('excel');
  if (columns.length === 1) {
    return <p className="text-xs font-medium wrap-anywhere">{columns[0]}</p>;
  }
  return (
    <label className="grid min-w-0 gap-1 text-xs font-medium">
      {t(`${KEYS}.column`, { total: columns.length })}
      <select
        className="min-w-0 w-full truncate rounded-md border bg-background px-2 py-1.5 focus-visible:ring-2 focus-visible:ring-ring"
        value={selectedIndex}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      >
        {columns.map((label, index) => (
          <option key={index} value={index}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SourceChangePreview({
  target,
  content,
}: Readonly<{
  target: SourceRangeTarget;
  content: SpreadsheetGrid;
}>) {
  const { t } = useTranslation('excel');
  const [column, setColumn] = useState(0);
  const selected = target.changes[column];
  const letter = columnLetter(target.columnIndex + selected.columnIndex);
  const labels = target.changes.map(({ columnIndex }) => {
    const name = content.columns[columnIndex];
    const address = columnLetter(target.columnIndex + columnIndex);
    return name ? `${address} · ${name}` : address;
  });
  const cells = selected.rowOffsets.map((offset) => ({
    address: `${letter}${target.rowIndex + offset + 1}`,
    value:
      offset === 0
        ? content.columns[selected.columnIndex]
        : content.rows[offset - 1][selected.columnIndex],
  }));
  return (
    <div className="min-w-0 space-y-2">
      <p className="text-xs text-muted-foreground">{t(`${KEYS}.scope`)}</p>
      <ChangeColumnPicker
        columns={labels}
        selectedIndex={column}
        onChange={setColumn}
      />
      <ChangePages key={selected.columnIndex} cells={cells} />
    </div>
  );
}
