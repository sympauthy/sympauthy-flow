import type { ClaimValueResource } from '@/client/model/ClaimValueResource'
import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'
import { claimValueResourceSchema } from '@/client/model/ClaimValueResource'

export type ClaimsFlowResource = FlowStepResource & {
  claims?: Array<ClaimValueResource>
}

export const claimsFlowResourceSchema: JSONSchemaType<ClaimsFlowResource> = {
  type: 'object',
  properties: {
    claims: {
      type: 'array',
      nullable: true,
      items: {
        ...claimValueResourceSchema
      }
    },
    ...flowStepResourceProperties
  },
  oneOf: [{ required: ['claims'] }, { required: ['redirect_url'] }],
  additionalProperties: true
}
