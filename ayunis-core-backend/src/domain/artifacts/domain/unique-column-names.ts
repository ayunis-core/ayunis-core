/**
 * Dataset rows reach JSX code keyed by column name, so a repeated name would
 * hide the earlier columns' values. The first occurrence keeps its name,
 * repeats get " 2", " 3", …, and a blank header becomes "Column N" by its
 * 1-based position. The names are stored and shown to the model, so they
 * stay language-neutral.
 */
export function uniqueColumnNames(columns: readonly string[]): string[] {
  const used = new Set<string>();
  return columns.map((column, index) => {
    const name = column.trim() === '' ? `Column ${index + 1}` : column;
    let unique = name;
    let suffix = 1;
    while (used.has(unique)) {
      suffix += 1;
      unique = `${name} ${suffix}`;
    }
    used.add(unique);
    return unique;
  });
}
