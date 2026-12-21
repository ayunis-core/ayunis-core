const MAX_VISIBLE_PAGES = 7;

type PaginationItemValue = number | 'leading-ellipsis' | 'trailing-ellipsis';

function isPositiveSafeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

export function getPaginationItems(
  currentPage: number,
  totalPages: number,
): readonly PaginationItemValue[] {
  if (
    !isPositiveSafeInteger(currentPage) ||
    !isPositiveSafeInteger(totalPages)
  ) {
    return [];
  }

  if (totalPages <= MAX_VISIBLE_PAGES) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);
  const items: PaginationItemValue[] = [1];
  if (windowStart > 2) items.push('leading-ellipsis');
  for (let page = windowStart; page <= windowEnd; page++) items.push(page);
  if (windowEnd < totalPages - 1) items.push('trailing-ellipsis');
  items.push(totalPages);
  return items;
}
