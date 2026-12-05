import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'

/**
 * The TOTP challenge, which waits for a code where `redirect_url` is absent, and otherwise sends the
 * person to the step the session stands on.
 */
export type TotpChallengeFlowResource = FlowStepResource & {
  redirect_url?: string
}

export const totpChallengeFlowResourceSchema: JSONSchemaType<TotpChallengeFlowResource> = {
  type: 'object',
  properties: {
    ...flowStepResourceProperties,
    redirect_url: {
      type: 'string',
      nullable: true
    }
  },
  additionalProperties: true
}
