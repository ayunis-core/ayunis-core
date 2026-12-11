import { describe, expect, it } from 'vitest';
import { rebaseFormula } from '@/features/excel-workbook/tools/spreadsheet-apply/lib/rebase-formula';

describe('rebaseFormula', () => {
  it('moves local A1 references with a table inserted away from A1', () => {
    expect(rebaseFormula('=SUM(B2:B10)', 3, 3)).toBe('=SUM(E5:E13)');
  });

  it('moves absolute and mixed references as coordinates of the proposal', () => {
    expect(rebaseFormula('=$B$2+B$2+$B2', 3, 3)).toBe('=$E$5+E$5+$E5');
  });

  it('moves full-column and full-row references', () => {
    expect(rebaseFormula('=SUM(B:B)+SUM($2:$2)', 3, 3)).toBe(
      '=SUM(E:E)+SUM($5:$5)',
    );
  });

  it("removes the artifact's virtual local-sheet qualifier", () => {
    expect(rebaseFormula("=Sheet1!B2+'Sheet1'!$C$3+Other!D4", 3, 3)).toBe(
      '=E5+$F$6+Other!D4',
    );
    expect(rebaseFormula("=Sheet1!B2+'Sheet1'!$C$3", 0, 0)).toBe('=B2+$C$3');
  });

  it('leaves function names, strings, and structured references unchanged', () => {
    expect(
      rebaseFormula('=LOG10(B2)+IF(A2="B2",Table1[A1],\'FY A1\'!C3)', 3, 3),
    ).toBe('=LOG10(E5)+IF(D5="B2",Table1[A1],\'FY A1\'!C3)');
  });

  it('preserves both endpoints of qualified ranges and external workbook references', () => {
    expect(
      rebaseFormula(
        "=SUM(Other!B2:C3)+'FY A1'!$B:$D+Other!2:3+[Book.xlsx]Sheet1!C3+B2",
        3,
        3,
      ),
    ).toBe("=SUM(Other!B2:C3)+'FY A1'!$B:$D+Other!2:3+[Book.xlsx]Sheet1!C3+E5");
  });

  it('preserves a 3-D reference ending in the virtual sheet name', () => {
    expect(rebaseFormula('=SUM(Jan:Sheet1!B2)+B2', 3, 3)).toBe(
      '=SUM(Jan:Sheet1!B2)+E5',
    );
  });

  it('is a no-op for the A1 target and non-formula cells', () => {
    expect(rebaseFormula('=SUM(B2:B10)', 0, 0)).toBe('=SUM(B2:B10)');
    expect(rebaseFormula('B2 is text', 3, 3)).toBe('B2 is text');
  });
});
