import type { JSONSchemaType } from 'ajv'
import {
  type ClaimConfiguration,
  claimConfigurationProperties
} from '@/client/model/ClaimConfiguration'

export type ClaimValueResource = ClaimConfiguration & {
  collected: boolean
  /** The value the account holds, of whatever JSON type the claim's type gives it. */
  value?: unknown
  /** The value offered as a default the person may change, of the same JSON type. */
  suggested_value?: unknown
}

// AJV's types have no schema for a property of any type, as `value` is, so this one is cast.
export const claimValueResourceSchema = {
  type: 'object',
  properties: {
    ...claimConfigurationProperties,
    collected: {
      type: 'boolean'
    },
    // Any value: a number claim holds a number, a boolean claim a boolean.
    value: {},
    suggested_value: {}
  },
  required: ['id', 'required', 'name', 'type', 'collected'],
  additionalProperties: true
} as unknown as JSONSchemaType<ClaimValueResource>
