/**
 * Return the value [record] holds under [key], or undefined where it holds none. A key the server
 * answers, as a claim's id or type, may name what every object inherits, as `constructor`, which a
 * plain index would find.
 */
export function getOwn<T>(
  record: Readonly<Record<string, T>> | undefined,
  key: string
): T | undefined {
  return record !== undefined && Object.hasOwn(record, key) ? record[key] : undefined
}
