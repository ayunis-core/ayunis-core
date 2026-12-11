export interface DialogTokens {
  type: 'session';
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface OfficeStubAddress {
  displayName: string;
  emailAddress: string;
}

/** A mail being composed, the item the pane's tools read and write. */
export interface OfficeStubComposeItem {
  inReplyTo?: string;
  subject: string;
  body: string;
  from: OfficeStubAddress;
  to: OfficeStubAddress[];
}

/** A received mail open in the reading pane, identified by its item id. */
export interface OfficeStubReadItem {
  internetMessageId?: string;
  itemId: string;
  subject: string;
  body: string;
  from: OfficeStubAddress;
}

export interface OfficeStubCall {
  method: string;
  args: unknown[];
}

export interface OfficeStubExcelRange {
  address: string;
  worksheetName: string;
  rowIndex: number;
  columnIndex: number;
  tableName?: string;
  visibility?: 'Visible' | 'Hidden' | 'VeryHidden';
  values: unknown[][];
  formulas: unknown[][];
  text: string[][];
  valueTypes: string[][];
}

export interface OfficeStubState {
  messages: string[];
  calls: OfficeStubCall[];
  launchEventHandlers(): string[];
  dispatchLaunchEvent(functionName: string): boolean;
  dialog: {
    url: string;
    closed: boolean;
    send(message: string): void;
    closeByUser(): void;
  } | null;
  selectItem(item: OfficeStubReadItem | null): void;
  failNextExcelWrite(): void;
  getExcelFormulas(
    worksheetName: string,
    address: string,
  ): unknown[][] | undefined;
  getExcelColumnWidth(worksheetName: string, columnIndex: number): number;
  setExcelRangeCell(
    rowIndex: number,
    columnIndex: number,
    value: unknown,
  ): void;
}

export type OfficeStubWindow = Window & { __officeStub: OfficeStubState };

export interface OfficeStubOptions {
    composeItem?: OfficeStubComposeItem;
    readItem?: OfficeStubReadItem;
    host?: 'Outlook' | 'Excel' | 'Word';
    excelApiSupported?: boolean;
    wordApiSupported?: boolean;
    excelRange?: OfficeStubExcelRange;
    excelWorksheetNames?: string[];
}
