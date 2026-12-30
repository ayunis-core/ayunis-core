export function isBlankOrgName(name: string): boolean {
  return !name || name.trim() === '';
}
