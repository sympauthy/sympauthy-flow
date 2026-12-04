import {
  type ValidationCodeResource,
  validationCodeResourceSchema
} from '@/client/model/ValidationCodeResource'
import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'

export type ClaimsValidationFlowResource = FlowStepResource & {
  code?: ValidationCodeResource
  /** Number of digits of the code, as the deployment configures it. Absent beside `redirect_url`. */
  code_length?: number
  redirect_url?: string
}

export const claimValidationFlowResourceSchema: JSONSchemaType<ClaimsValidationFlowResource> = {
  type: 'object',
  properties: {
    code: {
      ...validationCodeResourceSchema,
      nullable: true
    },
    code_length: {
      type: 'integer',
      minimum: 1,
      nullable: true
    },
    ...flowStepResourceProperties,
    redirect_url: {
      type: ['string'],
      nullable: true
    }
  },
  anyOf: [
    {
      required: ['code']
    },
    {
      required: ['redirect_url']
    }
  ],
  additionalProperties: true
}
