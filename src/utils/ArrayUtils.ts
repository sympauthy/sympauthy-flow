export function isArrayNotEmpty<T>(array: T[] | null | undefined): array is [T, ...T[]] {
  return array != null && array.length > 0
}

/**
 * Return [items] with [item] inserted before the first of them [compare] puts after it, without
 * sorting them again: they are sorted by [compare] already.
 */
export function insertSorted<T>(
  items: Array<T>,
  item: T,
  compare: (a: T, b: T) => number
): Array<T> {
  const index = items.findIndex((it) => compare(item, it) < 0)
  return index < 0 ? [...items, item] : [...items.slice(0, index), item, ...items.slice(index)]
}
