import type { JSONSchemaType } from 'ajv'
import { type FlowStepResource, flowStepResourceProperties } from '@/client/model/FlowStepResource'
import type { PasswordResource } from '@/client/model/PasswordResource'
import { passwordResourceSchema } from '@/client/model/PasswordResource'
import type { ProviderResource } from '@/client/model/ProviderResource'
import { providerResourceSchema } from '@/client/model/ProviderResource'
import {
  type PasskeyRequestOptionsResource,
  passkeyRequestOptionsResourceSchema
} from '@/client/model/PasskeyOptionsResource'

/**
 * Configuration of the sign-in step.
 *
 * The resource returns EITHER the sign-in configuration OR a `redirect_url` to
 * the step the end-user actually belongs on (e.g. an invitation flow redirects
 * to sign-up, an already authenticated end-user redirects to the next step).
 * Consumers must check `redirect_url` first; when it is set all config fields
 * are null.
 *
 * All URLs (`redirect_url`, `sign_up_redirect_url`, `reset_password_redirect_url`, provider
 * `authorize_url`)
 * are built by the server with the flow `state` already appended.
 */
export interface SignInFlowResource extends FlowStepResource {
  /** Password sign-in configuration; null/absent when password sign-in is disabled. */
  password?: PasswordResource
  /** Third-party providers to offer; null/empty when none. */
  providers?: Array<ProviderResource>
  /**
   * Options asking the browser for a passkey to sign in with, before anything is typed; absent when
   * passkeys are disabled, or when a person re-authenticating holds none.
   */
  passkey?: PasskeyRequestOptionsResource
  /** Link to the sign-up step; present iff sign-up is allowed for this attempt. */
  sign_up_redirect_url?: string
  /** Link to the first step resetting a forgotten password; present iff the reset is offered. */
  reset_password_redirect_url?: string
}

export const signInFlowResourceSchema: JSONSchemaType<SignInFlowResource> = {
  type: 'object',
  properties: {
    password: {
      ...passwordResourceSchema,
      nullable: true
    },
    providers: {
      type: 'array',
      items: {
        ...providerResourceSchema
      },
      nullable: true
    },
    passkey: {
      ...passkeyRequestOptionsResourceSchema,
      nullable: true
    },
    sign_up_redirect_url: {
      type: 'string',
      nullable: true
    },
    reset_password_redirect_url: {
      type: 'string',
      nullable: true
    },
    ...flowStepResourceProperties
  },
  additionalProperties: true
}
