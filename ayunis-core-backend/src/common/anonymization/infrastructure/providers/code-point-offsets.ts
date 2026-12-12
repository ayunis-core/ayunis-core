/**
 * The UTF-16 offset of every code point in `text`, plus a final entry for the
 * end of the string. Anonymization services return Python string indices,
 * which count code points, so their spans have to be translated before
 * substring/slice — those count UTF-16 code units, where an astral character
 * is two (AYC-905). The table's length is the code point count a service
 * sees, which is also what the input-size limit is measured in.
 */
export function utf16OffsetsByCodePoint(text: string): number[] {
  const offsets: number[] = [];
  for (let offset = 0; offset < text.length; offset += 1) {
    offsets.push(offset);
    if ((text.codePointAt(offset) ?? 0) > 0xffff) {
      offset += 1;
    }
  }
  offsets.push(text.length);
  return offsets;
}
