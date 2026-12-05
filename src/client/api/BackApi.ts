import { AbstractApi } from '@/client/AbstractApi'
import type { Pinia } from 'pinia'
import type { InjectionKey } from 'vue'
import type { ErrorApiResponse } from '@/client/ErrorApiResponse'
import type { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { type FlowResource, flowResultResourceSchema } from '@/client/model/FlowResource'

/**
 * Going back to the step before the one the person is on, from a step that carries a `back_url`.
 */
export class BackApi extends AbstractApi {
  constructor(pinia: Pinia) {
    super(pinia)
  }

  /**
   * Post to the `back_url` a step answered, sending the state as every flow `POST` does. It is sent
   * as it was given, its query naming the page it was issued on, to this app's own origin, as every
   * other call is.
   */
  async goBack(backUrl: string): Promise<SuccessApiResponse<FlowResource> | ErrorApiResponse> {
    const url = new URL(backUrl, document.location.href)
    return this.post({
      authenticated: true,
      path: url.pathname,
      query: url.searchParams,
      body: {},
      schema: flowResultResourceSchema
    })
  }
}

export const backApiKey: InjectionKey<BackApi> = Symbol('BackApi')
