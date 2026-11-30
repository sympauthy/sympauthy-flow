import { AbstractApi } from '@/client/AbstractApi'
import {
  type SessionContextResource,
  sessionContextResourceSchema
} from '@/client/model/SessionContextResource'
import type { Pinia } from 'pinia'
import type { ErrorApiResponse } from '@/client/ErrorApiResponse'
import type { SuccessApiResponse } from '@/client/SuccessApiResponse'

/**
 * How long the context is waited for. Each page waits for it before it is drawn, so one that does
 * not answer would leave the person in front of a blank page: past this, it counts as failed.
 */
const CONTEXT_TIMEOUT_IN_MS = 5000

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
      timeoutInMs: CONTEXT_TIMEOUT_IN_MS,
      path: '/api/v1/flow/context',
      schema: sessionContextResourceSchema
    })
  }
}
