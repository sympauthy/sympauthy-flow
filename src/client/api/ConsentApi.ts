import { AbstractApi } from '@/client/AbstractApi'
import type { Pinia } from 'pinia'
import type { InjectionKey } from 'vue'
import type { ConsentFlowResource } from '@/client/model/ConsentFlowResource'
import { consentFlowResourceSchema } from '@/client/model/ConsentFlowResource'
import type { FlowResource } from '@/client/model/FlowResource'
import { flowResultResourceSchema } from '@/client/model/FlowResource'
import type { ErrorApiResponse } from '@/client/ErrorApiResponse'
import type { SuccessApiResponse } from '@/client/SuccessApiResponse'

/** The code the server refuses an acceptance with when the step asks about a scope it left out. */
export const SCOPES_CHANGED_ERROR_CODE = 'flow.consent.scopes_changed'

export class ConsentApi extends AbstractApi {
  constructor(pinia: Pinia) {
    super(pinia)
  }

  async fetchConsent(): Promise<SuccessApiResponse<ConsentFlowResource> | ErrorApiResponse> {
    return this.get({
      authenticated: true,
      path: '/api/v1/flow/consent',
      schema: consentFlowResourceSchema
    })
  }

  /** Accept every one of [scopes], the scopes the page showed as the step listed them. */
  async accept(scopes: string[]): Promise<SuccessApiResponse<FlowResource> | ErrorApiResponse> {
    return this.post({
      authenticated: true,
      path: '/api/v1/flow/consent',
      body: { scopes },
      schema: flowResultResourceSchema
    })
  }
}

export const consentApiKey: InjectionKey<ConsentApi> = Symbol('ConsentApi')
