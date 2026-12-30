/*
 * The numbers in a column a model wrote, in German or English notation. One
 * separator can mean both: "18.200" is 18200 beside "18.450", but 18.2 beside
 * "0.125". The column decides, so that no value is off by a factor of 1000.
 */

type Separator = '.' | ',';

interface Amount {
  readonly negative: boolean;
  readonly digits: string;
  /** Its unit's power of ten, e.g. 6 for "Mio." */
  readonly exponent: number;
}

const MISSING = /^(?:[-–—/]*|k\. ?A\.|n\/?a|keine Angabe|unbekannt|unknown)$/i;
const MARKER = /\{\{[^{}]*\}\}/g;
/** Spaces and apostrophes that group digits: "18 200", "1'000". */
const DIGIT_GROUP = /(?<=\d)[\s'’](?=\d{3}(?!\d))/g;
const NUMBER = new RegExp(
  [
    String.raw`^(?:ca\.?|rund|etwa|about|[~≈])?\s*(?:[€$£]|EUR|USD|CHF)?\s*`,
    String.raw`(?<sign>[-+−–])?\s*(?:[€$£]\s*)?`,
    String.raw`(?<digits>\d(?:[\d.,]*\d)?)`,
    String.raw`(?<unit>\s*[%‰€$£°*(\p{L}].*)?$`,
  ].join(''),
  'iu',
);
/** Another number in the unit: "5 bis 10", "1e3", "10h30"; not "t CO2", "m2". */
const NUMBER_IN_UNIT = /[^\p{L}\d]\d|^(?!m[23](?!\d))\p{L}\d/iu;

const EXPONENTS: readonly (readonly [RegExp, number])[] = [
  [/^(?:Tsd|[Tt]ausend|[Tt]housand|[kT](?=€|$))/, 3],
  [/^(?:[Mm]io|[Mm]illion|M(?=€|$))/, 6],
  [/^(?:[Mm]rd|[Mm]illiarde|bn|billion)/, 9],
  // English "billion" is a German "Milliarde".
  [/^(?:Bio|Billion)/, 12],
];

/**
 * The values of a table's columns. A cell is `null` where there is no number
 * or it isn't clear; a column is `undefined` when it holds text.
 */
export function readColumns(
  columns: readonly (readonly string[])[],
): ((number | null)[] | undefined)[] {
  const amounts = columns.map(readColumn);
  const shared = sharedExponent(amounts.flatMap((column) => column ?? []));
  return amounts.map((column) =>
    column?.map((amount) => {
      if (!amount) return null;
      const value = Number(`${amount.digits}e${amount.exponent - shared}`);
      return amount.negative ? -value : value;
    }),
  );
}

/** The column's amounts, their digits as JavaScript writes them. */
function readColumn(cells: readonly string[]): (Amount | null)[] | undefined {
  const texts = cells.map((cell) => cell.replace(MARKER, '').trim());
  const written = texts.map(readCell);
  const decimals = decimalSeparators(written);
  const amounts = written.map((amount) => {
    const digits = amount && toDecimal(amount.digits, decimals);
    return digits ? { ...amount, digits } : null;
  });
  const numbers = amounts.filter((amount) => amount !== null).length;
  const others = texts.filter(
    (text, index) => amounts[index] === null && !MISSING.test(text),
  ).length;
  return numbers > others ? amounts : undefined;
}

const NONE: ReadonlySet<Separator> = new Set();

function readCell(text: string): Amount | undefined {
  const match = NUMBER.exec(text.replace(DIGIT_GROUP, ''))?.groups;
  if (!match) return undefined;
  const { digits, sign = '', unit = '' } = match;
  const name = unit.trim();
  if (NUMBER_IN_UNIT.test(name) || !toDecimal(digits, NONE)) return undefined;
  return {
    negative: /[-−–]/.test(sign),
    digits,
    exponent: EXPONENTS.find(([start]) => start.test(name))?.[1] ?? 0,
  };
}

/**
 * A chart all in millions stays in millions. With several scales, everything
 * is converted, since all series share one axis.
 */
function sharedExponent(amounts: readonly (Amount | null)[]): number {
  const exponents = new Set(
    amounts.flatMap((amount) => (amount ? [amount.exponent] : [])),
  );
  return exponents.size === 1 ? [...exponents][0] : 0;
}

/** The separators that can only start decimals somewhere in the column. */
function decimalSeparators(
  amounts: readonly (Amount | undefined)[],
): ReadonlySet<Separator> {
  return new Set(
    amounts.flatMap(
      (amount) => (amount && certainDecimal(amount.digits)) ?? [],
    ),
  );
}

function certainDecimal(digits: string): Separator | undefined {
  const separators = separatorsIn(digits);
  const last = separators.at(-1);
  if (!last || separators.indexOf(last) !== separators.length - 1) {
    return undefined;
  }
  if (separators.length > 1) return last;
  return /^[1-9]\d{0,2}[.,]\d{3}$/.test(digits) ? undefined : last;
}

/** "1.234,5" as "1234.5"; nothing when its groups don't add up. */
function toDecimal(
  digits: string,
  decimals: ReadonlySet<Separator>,
): string | undefined {
  const separators = separatorsIn(digits);
  const last = separators.at(-1);
  const isCertain = last !== undefined && certainDecimal(digits) === last;
  const isEither = separators.length === 1 && !isCertain;
  // A column that writes decimals both ways doesn't say which one this is.
  if (isEither && decimals.size > 1) return undefined;
  const isDecimal = last && (isCertain || (isEither && decimals.has(last)));
  const split = isDecimal ? digits.lastIndexOf(last) : digits.length;
  const whole = digits.slice(0, split);
  if (!/^\d+$|^\d{1,3}(?:\.\d{3})+$|^\d{1,3}(?:,\d{3})+$/.test(whole)) {
    return undefined;
  }
  return `${whole.replace(/[.,]/g, '')}.${digits.slice(split + 1)}`;
}

function separatorsIn(digits: string): Separator[] {
  return (digits.match(/[.,]/g) ?? []) as Separator[];
}
