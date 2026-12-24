import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'

export type ConsentFlowResource = FlowStepResource & {
  /** The codes of the scopes the person is asked to consent to, all at once, in the server's order. */
  scopes?: string[]
}

export const consentFlowResourceSchema: JSONSchemaType<ConsentFlowResource> = {
  type: 'object',
  properties: {
    scopes: {
      type: 'array',
      items: { type: 'string' },
      nullable: true
    },
    ...flowStepResourceProperties
  },
  anyOf: [{ required: ['redirect_url'] }, { required: ['scopes'] }],
  additionalProperties: true
}
