import type { JSONSchemaType } from 'ajv'

/**
 * Number of digits of a code sent by a server that does not publish one: the length it draws them at by default.
 */
export const defaultValidationCodeLength = 6

export type ValidationCodeResource = {
  id: string
  media: string
  reasons: Array<string>
  resend_date?: string
}

export const validationCodeResourceSchema: JSONSchemaType<ValidationCodeResource> = {
  type: 'object',
  properties: {
    id: {
      type: 'string'
    },
    media: {
      type: ['string']
    },
    reasons: {
      type: 'array',
      items: {
        type: ['string']
      }
    },
    resend_date: {
      type: 'string',
      nullable: true
    }
  },
  required: ['id', 'media', 'reasons'],
  additionalProperties: true
}
