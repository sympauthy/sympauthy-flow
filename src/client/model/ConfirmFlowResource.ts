import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'

export type ConfirmFlowResource = FlowStepResource & {
  action?: string
  requires_reauthentication?: boolean
}

export const confirmFlowResourceSchema: JSONSchemaType<ConfirmFlowResource> = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      nullable: true
    },
    requires_reauthentication: {
      type: 'boolean',
      nullable: true
    },
    ...flowStepResourceProperties
  },
  anyOf: [{ required: ['redirect_url'] }, { required: ['action'] }],
  additionalProperties: true
}
