import { useState } from 'react';

export function useResourceList<T extends { id: string }>(
  items: T[],
  onChange: (items: T[]) => void,
) {
  const [id, open] = useState<string>();
  const selected = items.find((item) => item.id === id);
  function add(item: T) {
    onChange([...items, item]);
    open(item.id);
  }
  function update(id: string, changes: Partial<T>) {
    onChange(
      items.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  }
  function remove(id: string) {
    onChange(items.filter((item) => item.id !== id));
  }
  return { selected, open, add, update, remove };
}
