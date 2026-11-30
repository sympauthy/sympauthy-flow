import type { JSONSchemaType } from 'ajv'

/**
 * One rule a password the end-user chooses is held to, published by a step where one is chosen.
 *
 * The page words the rule by its `code`; a code it does not know may appear in any release.
 */
export interface PasswordRuleResource {
  /** Code naming the rule, such as `min_length` or `max_length`. */
  code: string
  /** How `value` is written, such as `integer`. */
  type: string
  /** The value the deployment holds the rule to, written as `type` says. */
  value: unknown
}

// AJV's types have no schema for a property of any type, as `value` is, so this one is cast.
export const passwordRuleResourceSchema = {
  type: 'object',
  properties: {
    code: {
      type: 'string'
    },
    type: {
      type: 'string'
    },
    // Any value: its shape depends on `type`, which may be one the page does not know.
    value: {}
  },
  required: ['code', 'type', 'value'],
  additionalProperties: true
} as unknown as JSONSchemaType<PasswordRuleResource>
