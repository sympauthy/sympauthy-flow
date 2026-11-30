import type { Schema } from 'yup'

/** Return the error a schema refuses a value with, or undefined when it accepts it. */
export function errorOf(schema: Schema, value: unknown): string | undefined {
  try {
    schema.validateSync(value)
    return undefined
  } catch (e) {
    return (e as Error).message
  }
}
