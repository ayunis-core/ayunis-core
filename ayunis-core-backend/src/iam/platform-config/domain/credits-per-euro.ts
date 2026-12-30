export function isValidCreditsPerEuro(creditsPerEuro: number): boolean {
  return Number.isFinite(creditsPerEuro) && creditsPerEuro > 0;
}
