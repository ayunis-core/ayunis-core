export interface ConsumptionPricesFormValues {
  transcriptionEurPerMinute: string;
  ocrEurPerPage: string;
}

export type FairUseWindowName = 'short' | 'long';

/** Length in the window's unit (hours for short, days for long). */
export interface FairUseWindowFormValues {
  length: string;
  amountEur: string;
}

export type FairUseWindowsFormValues = Record<
  FairUseWindowName,
  FairUseWindowFormValues
>;
