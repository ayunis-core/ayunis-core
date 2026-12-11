import type { BrowserContext, Page } from '@playwright/test';
import { officeExcelWriteSupport } from './office-excel-write-stub';
import type {
  OfficeStubComposeItem,
  OfficeStubExcelRange,
  OfficeStubReadItem,
  OfficeStubOptions,
} from './office-host-stub.types';
export type {
  DialogTokens,
  OfficeStubAddress,
  OfficeStubCall,
  OfficeStubComposeItem,
  OfficeStubExcelRange,
  OfficeStubReadItem,
  OfficeStubState,
  OfficeStubWindow,
} from './office-host-stub.types';

const OFFICE_JS_URL =
  'https://officeapis.public.onecdn.static.microsoft/1/office.js';

// Playwright has no Office host, so office.js is replaced by the subset of
// the Office API the add-in pages call. messageParent records what the dialog
// would send; displayDialogAsync hands the test a handle to answer for it.
// Given a compose item, the mailbox serves it and records every call the
// add-in makes on it.
const officeStub = (
  item: OfficeStubComposeItem | null,
  readItem: OfficeStubReadItem | null,
  host: 'Outlook' | 'Excel' | 'Word',
  officeApiSupported: boolean,
  excelRange: OfficeStubExcelRange | null,
  excelWorksheetNames: string[],
) => `(() => {
  const mailboxHandlers = {};
  const state = { messages: [], calls: [], dialog: null };
  window.__officeStub = state;
  const mail = ${JSON.stringify(item)};
  let officeReadyRequested = false;
  const launchEventHandlers = {};
  state.launchEventHandlers = () =>
    officeReadyRequested ? Object.keys(launchEventHandlers) : [];
  state.dispatchLaunchEvent = (functionName) => {
    let completed = false;
    launchEventHandlers[functionName]({ completed: () => { completed = true; } });
    return completed;
  };
  const succeed = (callback, value) =>
    callback({ status: 'succeeded', value });
  const recorded = (method, run) => (...args) => {
    state.calls.push({ method, args: args.slice(0, -1) });
    run(...args);
  };
  const getter = (method, value) => ({
    getAsync: recorded(method, (callback) => succeed(callback, value())),
  });
  const composeItem = mail && {
    inReplyTo: mail.inReplyTo,
    subject: {
      ...getter('subject.getAsync', () => mail.subject),
      setAsync: recorded('subject.setAsync', (subject, callback) => {
        mail.subject = subject;
        succeed(callback);
      }),
    },
    from: getter('from.getAsync', () => mail.from),
    to: getter('to.getAsync', () => mail.to),
    cc: getter('cc.getAsync', () => []),
    body: {
      getAsync: recorded('body.getAsync', (_coercion, callback) =>
        succeed(callback, mail.body),
      ),
      setAsync: recorded('body.setAsync', (text, _options, callback) => {
        mail.body = text;
        succeed(callback);
      }),
      getTypeAsync: recorded('body.getTypeAsync', (callback) =>
        succeed(callback, 'html'),
      ),
      prependAsync: recorded('body.prependAsync', (text, _options, callback) => {
        mail.body = text + mail.body;
        succeed(callback);
      }),
    },
    getAttachmentsAsync: recorded('getAttachmentsAsync', (callback) =>
      succeed(callback, []),
    ),
    saveAsync: recorded('saveAsync', (callback) =>
      succeed(callback, 'e2e-item-id'),
    ),
  };
  const readItemFrom = (read) => read && {
    itemId: read.itemId,
    internetMessageId: read.internetMessageId,
    subject: read.subject,
    from: read.from,
    to: [],
    cc: [],
    attachments: [],
    body: {
      getAsync: recorded('body.getAsync', (_coercion, callback) =>
        succeed(callback, read.body),
      ),
    },
    displayReplyForm: (formData) => {
      state.calls.push({ method: 'displayReplyForm', args: [formData] });
    },
    displayReplyAllForm: (formData) => {
      state.calls.push({ method: 'displayReplyAllForm', args: [formData] });
    },
    displayReplyFormAsync: recorded('displayReplyFormAsync', (_data, callback) =>
      succeed(callback),
    ),
    displayReplyAllFormAsync: recorded(
      'displayReplyAllFormAsync',
      (_data, callback) => succeed(callback),
    ),
  };
  const mailbox = {
    item: readItemFrom(${JSON.stringify(readItem)}) ?? composeItem ?? undefined,
    addHandlerAsync: (type, handler, callback) => {
      mailboxHandlers[type] = handler;
      callback?.({ status: 'succeeded' });
    },
    removeHandlerAsync: (type, callback) => {
      delete mailboxHandlers[type];
      callback?.({ status: 'succeeded' });
    },
  };
  state.selectItem = (read) => {
    mailbox.item = readItemFrom(read) ?? undefined;
    mailboxHandlers.olkItemSelectedChanged?.({ type: 'olkItemSelectedChanged' });
  };
  const selectedRange = ${JSON.stringify(excelRange)};
  const excelWorksheet = selectedRange && {
    name: selectedRange.worksheetName,
    visibility: selectedRange.visibility ?? 'Visible',
    load: (properties) => state.calls.push({
      method: 'excel.worksheet.load',
      args: [properties],
    }),
  };
  const excelRange = selectedRange && {
    ...selectedRange,
    rowCount: selectedRange.values.length,
    columnCount: selectedRange.values[0]?.length ?? 0,
    cellCount:
      selectedRange.values.length * (selectedRange.values[0]?.length ?? 0),
    worksheet: excelWorksheet,
    load: (properties) => state.calls.push({
      method: 'excel.range.load',
      args: [properties],
    }),
  };
  const excelWorksheetNames = ${JSON.stringify(excelWorksheetNames)};
  const excelColumnName = (columnIndex) => {
    let value = columnIndex + 1;
    let name = '';
    while (value > 0) {
      value -= 1;
      name = String.fromCharCode(65 + (value % 26)) + name;
      value = Math.floor(value / 26);
    }
    return name;
  };
  const excelRangeAddress = (rowIndex, columnIndex, rowCount, columnCount) =>
    excelColumnName(columnIndex) + (rowIndex + 1) + ':' +
    excelColumnName(columnIndex + columnCount - 1) + (rowIndex + rowCount);
  const excelRanges = new Map();
  ${officeExcelWriteSupport}
  const seededGrid = (rowIndex, columnIndex, rowCount, columnCount, field) =>
    Array.from({ length: rowCount }, (_, rowOffset) =>
      Array.from({ length: columnCount }, (_, columnOffset) => {
        if (!selectedRange) return null;
        const sourceRow = rowIndex + rowOffset - selectedRange.rowIndex;
        const sourceColumn = columnIndex + columnOffset - selectedRange.columnIndex;
        return selectedRange[field]?.[sourceRow]?.[sourceColumn] ?? null;
      }),
    );
  const writableRange = (
    worksheetName,
    address,
    rowIndex,
    columnIndex,
    rowCount,
    columnCount,
  ) => {
    const key = worksheetName + '!' + address;
    const existing = excelRanges.get(key);
    if (existing) return existing;
    let values = seededGrid(
      rowIndex,
      columnIndex,
      rowCount,
      columnCount,
      'values',
    );
    let formulas = seededGrid(
      rowIndex,
      columnIndex,
      rowCount,
      columnCount,
      'formulas',
    );
    const range = {
      ...(key === selectedRange?.address ? excelRange : {}),
      address: worksheetName + '!' + address,
      rowIndex,
      columnIndex,
      rowCount,
      columnCount,
      rowHidden: false,
      columnHidden: false,
      hasSpill: false,
      load: (properties) => state.calls.push({
        method: 'excel.range.load',
        args: [properties],
      }),
      getMergedAreasOrNullObject: () => ({
        isNullObject: true,
        load: (properties) => state.calls.push({
          method: 'excel.mergedAreas.load',
          args: [properties],
        }),
      }),
      getSpecialCellsOrNullObject: () => formulaAreas(formulas, values, rowIndex, columnIndex),
      getTables: () => ({
        items: tableAt(worksheetName, rowIndex, columnIndex, rowCount, columnCount),
        load: (properties) => state.calls.push({
          method: 'excel.tables.load',
          args: [properties],
        }),
      }),
      clear: (applyTo) => {
        values = [];
        formulas = [];
        state.calls.push({
          method: 'excel.range.clear',
          args: [worksheetName, address, applyTo],
        });
      },
      format: {
        autofitColumns: () => state.calls.push({
          method: 'excel.range.autofitColumns',
          args: [worksheetName, address],
        }),
      },
      select: () => state.calls.push({
        method: 'excel.range.select',
        args: [worksheetName, address],
      }),
      __setCell: (absoluteRow, absoluteColumn, value) => {
        const localRow = absoluteRow - rowIndex;
        const localColumn = absoluteColumn - columnIndex;
        if (
          localRow < 0 ||
          localColumn < 0 ||
          localRow >= rowCount ||
          localColumn >= columnCount
        ) return;
        values[localRow][localColumn] = value;
        formulas[localRow][localColumn] = value;
      },
    };
    Object.defineProperty(range, 'values', {
      get: () => values,
      set: (value) => {
        values = applyCellPatch(values, value);
        formulas = applyCellPatch(formulas, value);
        state.calls.push({
          method: 'excel.range.values.set',
          args: [worksheetName, address, value],
        });
      },
    });
    Object.defineProperty(range, 'formulas', {
      get: () => formulas,
      set: (value) => {
        formulas = applyCellPatch(formulas, value);
        state.calls.push({
          method: 'excel.range.formulas.set',
          args: [worksheetName, address, value],
        });
      },
    });
    excelRanges.set(key, range);
    return range;
  };
  const excelAddressCoordinates = (address) => {
    const match = address.match(/^([A-Z]+)(\\d+):([A-Z]+)(\\d+)$/);
    if (!match) throw new Error('Unsupported Excel range address: ' + address);
    const columnIndex = (letters) =>
      [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
    const firstColumn = columnIndex(match[1]);
    const firstRow = Number(match[2]) - 1;
    const lastColumn = columnIndex(match[3]);
    const lastRow = Number(match[4]) - 1;
    return {
      rowIndex: firstRow,
      columnIndex: firstColumn,
      rowCount: lastRow - firstRow + 1,
      columnCount: lastColumn - firstColumn + 1,
    };
  };
  state.setExcelRangeCell = (rowOffset, columnOffset, value) => {
    if (!selectedRange) return;
    selectedRange.values[rowOffset][columnOffset] = value;
    selectedRange.formulas[rowOffset][columnOffset] = value;
    const absoluteRow = selectedRange.rowIndex + rowOffset;
    const absoluteColumn = selectedRange.columnIndex + columnOffset;
    excelRanges.forEach((range) =>
      range.__setCell(absoluteRow, absoluteColumn, value),
    );
  };
  const writableWorksheet = (name) => ({
    name,
    load: (properties) => state.calls.push({
      method: 'excel.worksheet.load',
      args: [properties],
    }),
    protection: {
      protected: false,
      load: (properties) => state.calls.push({
        method: 'excel.worksheet.protection.load',
        args: [properties],
      }),
    },
    getRange: (address) => {
      const coordinates = excelAddressCoordinates(address);
      return writableRange(
        name,
        address,
        coordinates.rowIndex,
        coordinates.columnIndex,
        coordinates.rowCount,
        coordinates.columnCount,
      );
    },
    getRangeByIndexes: (rowIndex, columnIndex, rowCount, columnCount) => {
      const address = excelRangeAddress(
        rowIndex,
        columnIndex,
        rowCount,
        columnCount,
      );
      return writableRange(
        name,
        address,
        rowIndex,
        columnIndex,
        rowCount,
        columnCount,
      );
    },
    tables: {
      add: (address, hasHeaders) => {
        state.calls.push({
          method: 'excel.tables.add',
          args: [name, address, hasHeaders],
        });
        return {
          delete: () => state.calls.push({
            method: 'excel.table.delete',
            args: [name, address],
          }),
        };
      },
    },
    activate: () => state.calls.push({
      method: 'excel.worksheet.activate',
      args: [name],
    }),
    delete: () => {
      state.calls.push({ method: 'excel.worksheet.delete', args: [name] });
      const index = excelWorksheetNames.indexOf(name);
      if (index >= 0) excelWorksheetNames.splice(index, 1);
    },
  });
  if (excelWorksheet) Object.assign(excelWorksheet, writableWorksheet(excelWorksheet.name));
  const excelWorksheets = {
    get items() {
      return excelWorksheetNames.map((name) => ({ name, visibility: 'Visible' }));
    },
    load: (properties) => state.calls.push({
      method: 'excel.worksheets.load',
      args: [properties],
    }),
    getItem: (name) => excelWorksheet?.name === name ? excelWorksheet : writableWorksheet(name),
    getItemOrNullObject: (name) => editableWorksheet(name), onDeleted: { add: () => ({}) },
    add: (name) => {
      state.calls.push({ method: 'excel.worksheets.add', args: [name] });
      excelWorksheetNames.push(name);
      return writableWorksheet(name);
    },
  };
  window.Excel = {
    run: async (callback) => callback({
      workbook: {
        worksheets: excelWorksheets,
        tables: {
          getItem: (key) => {
            if (namedTable && (key === namedTable.id || key === namedTable.name))
              return namedTable;
            throw new Error('Unknown Excel table: ' + key);
          },
        },
        getSelectedRange: () => {
          state.calls.push({ method: 'excel.getSelectedRange', args: [] });
          return excelRange;
        },
      },
      sync: async () => {
        state.calls.push({ method: 'excel.sync', args: [] });
        syncCellWrites();
      },
    }),
  };
  window.Office = {
    AsyncResultStatus: { Succeeded: 'succeeded', Failed: 'failed' },
    CoercionType: { Text: 'text', Html: 'html' },
    EventType: {
      DialogMessageReceived: 'dialogMessageReceived',
      DialogEventReceived: 'dialogEventReceived',
      ItemChanged: 'olkItemSelectedChanged',
    },
    actions: {
      associate: (name, handler) => {
        launchEventHandlers[name] = handler;
      },
    },
    MailboxEnums: {
      AttachmentContentFormat: {
        Base64: 'base64',
        Url: 'url',
        Eml: 'eml',
        ICalendar: 'iCalendar',
      },
    },
    onReady: () => {
      officeReadyRequested = true;
      return Promise.resolve({ host: '${host}', platform: 'OfficeOnline' });
    },
    HostType: { Word: 'Word' },
    DocumentMode: { ReadOnly: 'readOnly', ReadWrite: 'readWrite' },
    context: {
      host: '${host}',
      displayLanguage: 'en-US',
      requirements: {
        isSetSupported: (name, version) =>
          ('${host}' === 'Outlook' &&
            name === 'Mailbox' &&
            Number(version.split('.')[1] ?? 0) <= 14) ||
          ('${host}' === 'Excel' && name === 'ExcelApi' && ${officeApiSupported}) ||
          ('${host}' === 'Word' && name === 'WordApi' && ['1.1', '1.3'].includes(version) && ${officeApiSupported}),
      },
      mailbox,
      ui: {
        messageParent: (message) => state.messages.push(message),
        displayDialogAsync: (url, _options, callback) => {
          const handlers = {};
          state.dialog = {
            url,
            closed: false,
            send: (message) =>
              handlers.dialogMessageReceived({ message, origin: location.origin }),
            closeByUser: () => handlers.dialogEventReceived({ error: 12006 }),
          };
          callback({
            status: 'succeeded',
            value: {
              addEventHandler: (type, handler) => { handlers[type] = handler; },
              close: () => { state.dialog.closed = true; },
            },
          });
        },
      },
    },
  };
})();`;

export async function stubOfficeHost(
  target: Page | BrowserContext,
  options: OfficeStubOptions = {},
): Promise<void> {
  const body = officeStub(
    options.composeItem ?? null,
    options.readItem ?? null,
    options.host ?? 'Outlook',
    (options.host === 'Word'
      ? options.wordApiSupported
      : options.excelApiSupported) ?? true,
    options.excelRange ?? null,
    options.excelWorksheetNames ?? [],
  );
  await target.route(OFFICE_JS_URL, (route) =>
    route.fulfill({ contentType: 'application/javascript', body }),
  );
}
