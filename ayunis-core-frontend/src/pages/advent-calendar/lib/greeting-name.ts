const TITLE = /^(dr|prof|herr|frau|mr|mrs|ms)\.?$/i;
const NAME_WORD = /^\p{L}[\p{L}'-]*$/u;
const MAX_LENGTH = 16;

export function greetingName(fullName: string | undefined): string | null {
  if (!fullName || fullName.includes('@')) return null;
  const first = fullName
    .trim()
    .split(/\s+/)
    .find((word) => !TITLE.test(word));
  if (!first || first.length > MAX_LENGTH || !NAME_WORD.test(first)) {
    return null;
  }
  return first.charAt(0).toLocaleUpperCase('de') + first.slice(1);
}
