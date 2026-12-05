export interface LetterheadConfig {
  firstPagePdf: Buffer;
  continuationPagePdf?: Buffer;
  firstPageMargins: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  continuationPageMargins: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
}
