import type { Pinia } from 'pinia'
import type { ContextApi } from '@/client/api/ContextApi'
import type { SessionContextResource } from '@/client/model/SessionContextResource'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import type { ErrorApiResponse } from '@/client/ErrorApiResponse'
import { applyUiLocales } from '@/i18n'
import { useSessionContext } from '@/stores/SessionContextStore'
import { getSessionId } from '@/utils/StateUtils'
import { canUsePasskey } from '@/utils/PasskeyUtils'

type Loading = { session: string; done: Promise<void> }

/**
 * Loads the context of the session a page is reached with, and draws the pages with it. Where the
 * browser cannot use a passkey, it also tells the server so, which then offers none.
 *
 * A session's client and languages do not change while it runs, so its context is loaded once
 * for the visit, and again only for a page reached with another session's state, or after a load
 * that failed. What the browser can do is said the same way, once.
 */
export class SessionContextService {
  private loading: Loading | undefined = undefined
  private saying: Loading | undefined = undefined

  constructor(
    private readonly contextApi: ContextApi,
    private readonly pinia: Pinia
  ) {}

  /**
   * Load the context of the session the state names, and tell the server what the browser cannot
   * do, before the page's step is loaded: the steps the server decides from then on follow it. It
   * never rejects: the language and the name of the application frame a page, and neither is worth
   * stopping a person over, nor is a passkey the browser fails to run.
   */
  async load(state: string): Promise<void> {
    // The server may sign another state for each step of a session: it is the session that counts.
    const session = getSessionId(state) ?? state
    if (this.loading?.session !== session) {
      const loading = { session } as Loading
      this.loading = loading
      loading.done = this.fetchAndApply(state, loading)
    }
    if (this.saying?.session !== session && !canUsePasskey()) {
      const saying = { session } as Loading
      this.saying = saying
      saying.done = this.sayCannotUsePasskey(state, saying)
    }
    await Promise.all([this.loading.done, this.saying?.done])
  }

  /**
   * Tell the server the browser cannot use a passkey. A refusal is not sent again while the page is
   * loaded, since it would be refused again; any other failure is tried again on the next page.
   * Until it goes through, the server offers passkeys.
   */
  private async sayCannotUsePasskey(state: string, saying: Loading) {
    let response: Awaited<ReturnType<ContextApi['updateContext']>> | undefined
    try {
      response = await this.contextApi.updateContext(state, { passkey: false })
    } catch (error) {
      // An answer the page cannot read, such as a gateway's page sent as JSON.
      console.error('Failed to tell the server the browser cannot use a passkey.', error)
    }
    if (response instanceof SuccessApiResponse || (response !== undefined && isRefusal(response))) {
      return
    }
    if (this.saying === saying) {
      this.saying = undefined
    }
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

/** Return whether [response] is the server refusing the request, rather than failing to answer it. */
function isRefusal(response: ErrorApiResponse): boolean {
  const status = response.response?.status
  return response.error !== undefined && status !== undefined && status >= 400 && status < 500
}
