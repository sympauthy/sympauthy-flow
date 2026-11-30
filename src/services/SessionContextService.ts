import type { Pinia } from 'pinia'
import type { ContextApi } from '@/client/api/ContextApi'
import type { SessionContextResource } from '@/client/model/SessionContextResource'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { applyUiLocales } from '@/i18n'
import { useSessionContext } from '@/stores/SessionContextStore'
import { getSessionId } from '@/utils/StateUtils'

/**
 * Loads the context of the session a page is reached with, and draws the pages with it.
 *
 * A session's client and languages do not change while it runs, so its context is loaded once
 * for the visit, and again only for a page reached with another session's state.
 */
export class SessionContextService {
  private loading: { session: string; done: Promise<void> } | undefined = undefined

  constructor(
    private readonly contextApi: ContextApi,
    private readonly pinia: Pinia
  ) {}

  async load(state: string): Promise<void> {
    // The server may sign another state for each step of a session: it is the session that counts.
    const session = getSessionId(state) ?? state
    if (this.loading?.session !== session) {
      this.loading = { session, done: this.fetchAndApply(state) }
    }
    return this.loading.done
  }

  private async fetchAndApply(state: string) {
    const context = await this.fetchContext(state)
    useSessionContext(this.pinia).client = context.client
    applyUiLocales(context.ui_locales ?? [])
  }

  /**
   * Fetch the context, or an empty one where it cannot be loaded: the language and the name of the
   * application frame a page, and neither is worth stopping a person over. The step's own answer
   * says what went wrong.
   */
  private async fetchContext(state: string): Promise<SessionContextResource> {
    try {
      const response = await this.contextApi.fetchContext(state)
      if (response instanceof SuccessApiResponse) {
        return response.content
      }
    } catch (error) {
      // An answer the page cannot read, such as a gateway's page sent as JSON.
      console.error('Failed to read the context of the session.', error)
    }
    return {}
  }
}
