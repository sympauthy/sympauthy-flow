import { AbstractApi } from '@/client/AbstractApi'
import {
  type SessionContextResource,
  sessionContextResourceSchema
} from '@/client/model/SessionContextResource'
import type { Pinia } from 'pinia'
import type { ErrorApiResponse } from '@/client/ErrorApiResponse'
import type { SuccessApiResponse } from '@/client/SuccessApiResponse'

export class ContextApi extends AbstractApi {
  constructor(pinia: Pinia) {
    super(pinia)
  }

  /**
   * Fetch the context of the session the given state names. The state is given rather than read
   * from the address: the context is loaded before the page reached with it is drawn.
   */
  async fetchContext(
    state: string
  ): Promise<SuccessApiResponse<SessionContextResource> | ErrorApiResponse> {
    return this.get({
      authenticated: true,
      state,
      path: '/api/v1/flow/context',
      schema: sessionContextResourceSchema
    })
  }
}
