import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'
import {
  type PasskeyCreationOptionsResource,
  passkeyCreationOptionsResourceSchema
} from '@/client/model/PasskeyOptionsResource'

/**
 * The passkey enrollment: the options creating a passkey, or the `redirect_url` of the step the
 * session stands on when it is not this one, beside which the options are absent.
 */
export type PasskeyEnrollFlowResource = FlowStepResource & {
  passkey?: PasskeyCreationOptionsResource
}

export const passkeyEnrollFlowResourceSchema: JSONSchemaType<PasskeyEnrollFlowResource> = {
  type: 'object',
  properties: {
    ...flowStepResourceProperties,
    passkey: {
      ...passkeyCreationOptionsResourceSchema,
      nullable: true
    }
  },
  anyOf: [{ required: ['redirect_url'] }, { required: ['passkey'] }],
  additionalProperties: true
}
