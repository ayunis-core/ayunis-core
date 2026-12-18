import { describe, expect, it } from 'vitest';
import {
  parseWorksheetEdit,
  resolveWorksheetEditPii,
  toolCallOutcome,
  type WorksheetEdit,
} from '@/features/excel-workbook/tools/worksheet-edit/model/worksheet-edit';

const masks = new Map([['{{pii:PERSON_NAME_1}}', 'Erika Mustermann']]);
const resolve = (text: string) =>
  text.replace(/\{\{pii:[^}]+\}\}/g, (token) => masks.get(token) ?? token);

describe('resolveWorksheetEditPii', () => {
  it('writes the original values of anonymized cells and names', () => {
    const edit: WorksheetEdit = {
      worksheetName: 'Contacts',
      cells: {
        address: 'A2:B2',
        values: [['{{pii:PERSON_NAME_1}}', 42]],
      },
      newName: '{{pii:PERSON_NAME_1}} contacts',
    };

    expect(resolveWorksheetEditPii(edit, resolve)).toEqual({
      worksheetName: 'Contacts',
      cells: { address: 'A2:B2', values: [['Erika Mustermann', 42]] },
      newName: 'Erika Mustermann contacts',
    });
  });

  it('refuses an edit with a token the pane cannot resolve, so no placeholder reaches the workbook', () => {
    expect(
      resolveWorksheetEditPii(
        {
          worksheetName: 'Contacts',
          cells: { address: 'A2', values: [['{{pii:PERSON_NAME_2}}']] },
        },
        resolve,
      ),
    ).toBeNull();
  });

  it('refuses a formula carrying a token, which would send the original value wherever the formula points', () => {
    expect(
      resolveWorksheetEditPii(
        {
          worksheetName: 'Contacts',
          cells: {
            address: 'A2',
            values: [['="Dear "&"{{pii:PERSON_NAME_1}}"']],
          },
        },
        resolve,
      ),
    ).toBeNull();
  });
});

describe('parseWorksheetEdit', () => {
  it.each([
    [{ cells: { address: 'Payroll!A1', values: [[1]] } }],
    [{ cells: { address: 'TotalBudget', values: [[1]] } }],
    [
      {
        cells: {
          address: 'A1:A501',
          values: Array.from({ length: 501 }, () => [1]),
        },
      },
    ],
    [{ columnWidths: [{ columns: 'A:XFD', width: 40 }] }],
    [{ columnWidths: [{ columns: 'A', width: 40, autofit: true }] }],
    [{ columnWidths: [{ columns: 'A', autofit: false }] }],
  ])(
    'refuses %j, which the backend rejects but the card still renders',
    (params) => {
      expect(
        parseWorksheetEdit({ worksheetName: 'Budget', ...params }),
      ).toBeNull();
    },
  );
});

describe('parseWorksheetEdit with strict-provider placeholders', () => {
  it('treats null as an omitted parameter, so a valid strict call stays reviewable', () => {
    expect(
      parseWorksheetEdit({
        worksheetName: 'Budget',
        cells: null,
        columnWidths: [{ columns: 'A', width: 40, autofit: null }],
        newName: null,
      }),
    ).toEqual({
      worksheetName: 'Budget',
      columnWidths: [{ columns: 'A', width: 40 }],
    });
  });

  it('keeps an anonymized new name for resolution instead of rejecting its token', () => {
    const edit = parseWorksheetEdit({
      worksheetName: 'Budget',
      newName: '{{pii:PERSON_NAME_1}} contacts',
    });
    expect(edit && resolveWorksheetEditPii(edit, resolve)).toEqual({
      worksheetName: 'Budget',
      newName: 'Erika Mustermann contacts',
    });
  });
});

describe('toolCallOutcome', () => {
  it.each([
    [undefined, 'pending'],
    ['Tool execution is handled externally', 'accepted'],
    [
      "The tool didn't provide any result due to the following error in tool usage: Invalid parameters",
      'rejected',
    ],
  ])(
    'reads %s as %s, so a rejected call never offers Review',
    (result, outcome) => {
      expect(toolCallOutcome(result)).toBe(outcome);
    },
  );
});
