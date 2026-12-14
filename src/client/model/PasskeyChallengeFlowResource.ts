import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'
import {
  type PasskeyRequestOptionsResource,
  passkeyRequestOptionsResourceSchema
} from '@/client/model/PasskeyOptionsResource'

/**
 * The passkey challenge: the options asking for one of the account's passkeys, or the
 * `redirect_url` of the step the session stands on when it is not this one, beside which the
 * options are absent.
 */
export type PasskeyChallengeFlowResource = FlowStepResource & {
  passkey?: PasskeyRequestOptionsResource
}

export const passkeyChallengeFlowResourceSchema: JSONSchemaType<PasskeyChallengeFlowResource> = {
  type: 'object',
  properties: {
    ...flowStepResourceProperties,
    passkey: {
      ...passkeyRequestOptionsResourceSchema,
      nullable: true
    }
  },
  anyOf: [{ required: ['redirect_url'] }, { required: ['passkey'] }],
  additionalProperties: true
}
