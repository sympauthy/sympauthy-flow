import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'

/**
 * Why the session failed, or, when it has not failed, a `redirect_url` to the step it stands on and
 * none of the other fields.
 */
export type FlowErrorResource = FlowStepResource & {
  error_code?: string
  details?: string
  description?: string
}

export const flowErrorResourceSchema: JSONSchemaType<FlowErrorResource> = {
  type: 'object',
  properties: {
    ...flowStepResourceProperties,
    error_code: {
      type: ['string'],
      nullable: true
    },
    details: {
      type: ['string'],
      nullable: true
    },
    description: {
      type: ['string'],
      nullable: true
    }
  },
  anyOf: [{ required: ['redirect_url'] }, { required: ['error_code'] }],
  additionalProperties: true
}
