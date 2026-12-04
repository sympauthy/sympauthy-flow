import type { JSONSchemaType } from 'ajv'
import {
  type ClaimConfiguration,
  claimConfigurationProperties
} from '@/client/model/ClaimConfiguration'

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
  value?: unknown
}

// AJV's types have no schema for a property of any type, as `value` is, so this one is cast.
export const collectableClaimResourceSchema = {
  type: 'object',
  properties: {
    ...claimConfigurationProperties,
    // Any value, of the JSON type the claim's type gives it.
    value: {}
  },
  required: ['id', 'required', 'name', 'type'],
  additionalProperties: true
} as unknown as JSONSchemaType<CollectableClaimResource>
