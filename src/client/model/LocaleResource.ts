import type { JSONSchemaType } from 'ajv'

/** A language a person may pick for a claim of type `locale`. */
export type LocaleResource = {
  /** Its BCP 47 tag, as `fr` or `en-US`. */
  id: string
  /** Its name in its own language, as *français*. */
  name: string
}

export const localeResourceSchema: JSONSchemaType<LocaleResource> = {
  type: 'object',
  properties: {
    id: {
      type: 'string'
    },
    name: {
      type: 'string'
    }
  },
  required: ['id', 'name'],
  additionalProperties: true
}
