import type { JSONSchemaType } from 'ajv'
import type { ClaimConfiguration } from '@/client/model/ClaimConfiguration'

/**
 * A claim to collect from the end-user on a flow step (e.g. sign-up).
 *
 * Carries everything needed to render and validate the input field:
 * `id`, `required`, `name`, `type` and an optional `group`. On the sign-up step, a claim the
 * invitation locks also carries `locked`, and the `value` it is drawn filled in with; the other
 * steps never answer them.
 */
export type CollectableClaimResource = ClaimConfiguration & {
  /** The value the invitation locks the claim to; present only where `locked` is true. */
  value?: string
}

export const collectableClaimResourceSchema: JSONSchemaType<CollectableClaimResource> = {
  type: 'object',
  properties: {
    id: {
      type: 'string'
    },
    required: {
      type: 'boolean'
    },
    name: {
      type: 'string'
    },
    type: {
      type: 'string',
      enum: ['email', 'string', 'timezone', 'date', 'phone_number']
    },
    group: {
      type: 'string',
      enum: ['identity', 'address'],
      nullable: true
    },
    locked: {
      type: 'boolean',
      nullable: true
    },
    value: {
      type: 'string',
      nullable: true
    }
  },
  required: ['id', 'required', 'name', 'type'],
  additionalProperties: true
}
