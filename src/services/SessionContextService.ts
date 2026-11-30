import type { Pinia } from 'pinia'
import type { ContextApi } from '@/client/api/ContextApi'
import type { SessionContextResource } from '@/client/model/SessionContextResource'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { applyUiLocales } from '@/i18n'
import { useSessionContext } from '@/stores/SessionContextStore'
import { getSessionId } from '@/utils/StateUtils'

type Loading = { session: string; done: Promise<void> }

/**
 * Loads the context of the session a page is reached with, and draws the pages with it.
 *
 * A session's client and languages do not change while it runs, so its context is loaded once
 * for the visit, and again only for a page reached with another session's state, or after a load
 * that failed.
 */
export class SessionContextService {
  private loading: Loading | undefined = undefined

  constructor(
    private readonly contextApi: ContextApi,
    private readonly pinia: Pinia
  ) {}

  /**
   * Load the context of the session the state names. It never rejects: the language and the name
   * of the application frame a page, and neither is worth stopping a person over.
   */
  async load(state: string): Promise<void> {
    // The server may sign another state for each step of a session: it is the session that counts.
    const session = getSessionId(state) ?? state
    if (this.loading?.session !== session) {
      const loading = { session } as Loading
      this.loading = loading
      loading.done = this.fetchAndApply(state, loading)
    }
    return this.loading.done
  }

  private async fetchAndApply(state: string, loading: Loading) {
    const context = await this.fetchContext(state)
    // A page reached with another session's state meanwhile has a load of its own, which answers.
    if (this.loading !== loading) {
      return
    }
    if (context === undefined) {
      // The page is drawn as with an empty context, and the next one tries again.
      this.loading = undefined
    }
    try {
      useSessionContext(this.pinia).client = context?.client
      applyUiLocales(context?.ui_locales ?? [])
    } catch (error) {
      console.error('Failed to draw the pages with the context of the session.', error)
    }
  }

  /**
   * Fetch the context, or undefined where it cannot be loaded. The step's own answer says what
   * went wrong.
   */
  private async fetchContext(state: string): Promise<SessionContextResource | undefined> {
    try {
      const response = await this.contextApi.fetchContext(state)
      if (response instanceof SuccessApiResponse) {
        return response.content
      }
    } catch (error) {
      // An answer the page cannot read, such as a gateway's page sent as JSON.
      console.error('Failed to read the context of the session.', error)
    }
    return undefined
  }
}
