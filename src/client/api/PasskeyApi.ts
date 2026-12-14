import { AbstractApi } from '@/client/AbstractApi'
import type { Pinia } from 'pinia'
import type { InjectionKey } from 'vue'
import {
  type PasskeyEnrollFlowResource,
  passkeyEnrollFlowResourceSchema
} from '@/client/model/PasskeyEnrollFlowResource'
import {
  type PasskeyChallengeFlowResource,
  passkeyChallengeFlowResourceSchema
} from '@/client/model/PasskeyChallengeFlowResource'
import { type FlowResource, flowResultResourceSchema } from '@/client/model/FlowResource'
import type { ErrorApiResponse } from '@/client/ErrorApiResponse'
import type { SuccessApiResponse } from '@/client/SuccessApiResponse'
import type { PasskeyCredentialJSON } from '@/utils/PasskeyUtils'

export class PasskeyApi extends AbstractApi {
  constructor(pinia: Pinia) {
    super(pinia)
  }

  async fetchEnrollment(): Promise<
    SuccessApiResponse<PasskeyEnrollFlowResource> | ErrorApiResponse
  > {
    return this.get({
      authenticated: true,
      path: '/api/v1/flow/mfa/passkey/enroll',
      schema: passkeyEnrollFlowResourceSchema
    })
  }

  /** Register the passkey the browser created, as its `toJSON` serializes it. */
  async register(
    credential: PasskeyCredentialJSON
  ): Promise<SuccessApiResponse<FlowResource> | ErrorApiResponse> {
    return this.post({
      authenticated: true,
      path: '/api/v1/flow/mfa/passkey/enroll',
      body: credential,
      schema: flowResultResourceSchema
    })
  }

  async fetchChallenge(): Promise<
    SuccessApiResponse<PasskeyChallengeFlowResource> | ErrorApiResponse
  > {
    return this.get({
      authenticated: true,
      path: '/api/v1/flow/mfa/passkey',
      schema: passkeyChallengeFlowResourceSchema
    })
  }

  /** Answer the challenge with the passkey the browser answered, as its `toJSON` serializes it. */
  async submitChallenge(
    credential: PasskeyCredentialJSON
  ): Promise<SuccessApiResponse<FlowResource> | ErrorApiResponse> {
    return this.post({
      authenticated: true,
      path: '/api/v1/flow/mfa/passkey',
      body: credential,
      schema: flowResultResourceSchema
    })
  }
}

export const passkeyApiKey: InjectionKey<PasskeyApi> = Symbol('PasskeyApi')
