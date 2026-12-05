import { describe, expect, it } from 'vitest';
import {
  isValidPriceInput,
  toConsumptionPricesDto,
  toConsumptionPricesFormValues,
} from './consumption-price-input';

describe('consumption price input', () => {
  it('sends an emptied field as no price and 0 as a free price', () => {
    expect(
      toConsumptionPricesDto({
        transcriptionEurPerMinute: ' ',
        ocrEurPerPage: '0',
      }),
    ).toEqual({
      transcriptionEurPerMinute: null,
      ocrEurPerPage: 0,
    });
  });

  it('shows no price as an empty field and a free price as 0', () => {
    expect(
      toConsumptionPricesFormValues({
        transcriptionEurPerMinute: null,
        ocrEurPerPage: 0,
      }),
    ).toEqual({
      transcriptionEurPerMinute: '',
      ocrEurPerPage: '0',
    });
  });

  it.each(['-0.01', 'abc', '0,006', 'Infinity'])(
    'rejects %p instead of saving it as no price',
    (input) => {
      expect(isValidPriceInput(input)).toBe(false);
    },
  );
});
