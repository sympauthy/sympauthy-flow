import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'

/**
 * The TOTP enrollment: the secret to add to an authenticator, or the `redirect_url` of the step the
 * session stands on when it is not this one, beside which the secret is absent.
 */
export type TotpEnrollFlowResource = FlowStepResource & {
  redirect_url?: string
  uri?: string
  secret?: string
}

export const totpEnrollFlowResourceSchema: JSONSchemaType<TotpEnrollFlowResource> = {
  type: 'object',
  properties: {
    ...flowStepResourceProperties,
    redirect_url: {
      type: 'string',
      nullable: true
    },
    uri: {
      type: 'string',
      nullable: true
    },
    secret: {
      type: 'string',
      nullable: true
    }
  },
  anyOf: [{ required: ['redirect_url'] }, { required: ['uri', 'secret'] }],
  additionalProperties: true
}
