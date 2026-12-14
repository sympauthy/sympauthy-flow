import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, type Pinia } from 'pinia'
import { ContextApi } from '@/client/api/ContextApi'
import { SessionContextService } from '@/services/SessionContextService'
import { useSessionContext } from '@/stores/SessionContextStore'
import * as i18nModule from '@/i18n'
import { i18n } from '@/i18n'

function base64Url(value: string): string {
  return btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function makeState(sessionId: string, issuedAt: number): string {
  const payload = JSON.stringify({ sub: sessionId, iat: issuedAt })
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(payload)}.signature`
}

const SESSION = '3f2504e0-4f89-11d3-9a0c-0305e82c3301'
const OTHER_SESSION = '9b2c7d1e-0a4f-4e8b-8c3d-5f6a7b8c9d0e'

function stubBrowserLanguages(languages: Array<string>) {
  vi.stubGlobal('navigator', { languages, language: languages[0] })
}

/** Stand for a browser that can use a passkey, or for one that cannot. */
function stubPasskeyBrowser(capable: boolean) {
  const toJSON = () => ({})
  vi.stubGlobal(
    'PublicKeyCredential',
    capable
      ? {
          parseCreationOptionsFromJSON: () => ({}),
          parseRequestOptionsFromJSON: () => ({}),
          prototype: { toJSON }
        }
      : undefined
  )
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })
}

describe('SessionContextService', () => {
  let pinia: Pinia
  let fetchMock: ReturnType<typeof vi.fn>
  let service: SessionContextService

  // Only English ships: a French the pages hold for these tests alone shows which language is chosen.
  beforeAll(() => {
    i18n.global.setLocaleMessage('fr', {})
  })

  beforeEach(() => {
    vi.stubGlobal('document', { location: { protocol: 'https:', host: 'auth.example.com' } })
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    stubBrowserLanguages(['en'])
    stubPasskeyBrowser(true)
    // The pages' language is the app's own, shared by every test: each starts from English.
    i18n.global.locale.value = 'en'
    pinia = createPinia()
    service = new SessionContextService(new ContextApi(pinia), pinia)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('names the client of the context', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { client: { id: 'acme', display_name: 'Acme Notes' }, ui_locales: ['fr'] })
    )

    await service.load(makeState(SESSION, 1))

    expect(useSessionContext(pinia).clientName).toBe('Acme Notes')
  })

  it('asks for the context of the given state, in the language the pages draw in', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, {}))
    const state = makeState(SESSION, 1)

    await service.load(state)

    const [url, init] = fetchMock.mock.calls[0]!
    expect(new URL(url).pathname).toBe('/api/v1/flow/context')
    expect(new URL(url).searchParams.get('state')).toBe(state)
    expect((init.headers as Headers).get('Accept-Language')).toBe('en')
  })

  it('draws in the first language the client asked for that the pages translate', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ui_locales: ['de', 'fr', 'en'] }))

    await service.load(makeState(SESSION, 1))

    expect(i18n.global.locale.value).toBe('fr')
  })

  it("matches the client's languages ignoring case, and by their language alone", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ui_locales: ['FR-ca', 'en'] }))

    await service.load(makeState(SESSION, 1))

    expect(i18n.global.locale.value).toBe('fr')
  })

  it("draws in the client's languages ahead of the browser's", async () => {
    stubBrowserLanguages(['fr'])
    fetchMock.mockResolvedValue(jsonResponse(200, { ui_locales: ['en'] }))

    await service.load(makeState(SESSION, 1))

    expect(i18n.global.locale.value).toBe('en')
  })

  it("draws in the browser's languages where the client asked for none", async () => {
    stubBrowserLanguages(['de', 'fr'])
    fetchMock.mockResolvedValue(jsonResponse(200, {}))

    await service.load(makeState(SESSION, 1))

    expect(i18n.global.locale.value).toBe('fr')
  })

  it('draws in English where none of the languages asked for is translated', async () => {
    stubBrowserLanguages(['de'])
    fetchMock.mockResolvedValue(jsonResponse(200, { ui_locales: ['ja', 'it-IT'] }))

    await service.load(makeState(SESSION, 1))

    expect(i18n.global.locale.value).toBe('en')
  })

  it('says the language it chose on the calls that follow', async () => {
    fetchMock.mockImplementation(async () => jsonResponse(200, { ui_locales: ['fr'] }))

    await service.load(makeState(SESSION, 1))
    await service.load(makeState(OTHER_SESSION, 1))

    expect((fetchMock.mock.calls[1]![1].headers as Headers).get('Accept-Language')).toBe('fr')
  })

  it('loads the context once for a session, whichever of its states a page is reached with', async () => {
    fetchMock.mockImplementation(async () => jsonResponse(200, {}))

    await Promise.all([service.load(makeState(SESSION, 1)), service.load(makeState(SESSION, 2))])
    await service.load(makeState(SESSION, 3))

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("loads the context again for another session's state", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { client: { id: 'acme', display_name: 'Acme' } }))
      .mockResolvedValueOnce(jsonResponse(200, {}))

    await service.load(makeState(SESSION, 1))
    await service.load(makeState(OTHER_SESSION, 1))

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(useSessionContext(pinia).client).toBeUndefined()
  })

  it('keeps the context of the session a page was last reached with, whichever answers last', async () => {
    let answerFirst: (response: Response) => void = () => {}
    fetchMock
      .mockReturnValueOnce(new Promise<Response>((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce(jsonResponse(200, { client: { id: 'b', display_name: 'B' } }))

    const first = service.load(makeState(SESSION, 1))
    await service.load(makeState(OTHER_SESSION, 1))
    answerFirst(jsonResponse(200, { client: { id: 'a', display_name: 'A' } }))
    await first

    expect(useSessionContext(pinia).clientName).toBe('B')
  })

  it('loads the context again after a load that failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock
      .mockResolvedValueOnce(jsonResponse(500, { error_code: 'unknown' }))
      .mockResolvedValueOnce(jsonResponse(200, { client: { id: 'acme', display_name: 'Acme' } }))

    await service.load(makeState(SESSION, 1))
    await service.load(makeState(SESSION, 2))

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(useSessionContext(pinia).clientName).toBe('Acme')
  })

  it('never stops a page over the context, even where drawing with it fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(i18nModule, 'applyUiLocales').mockImplementation(() => {
      throw new Error('Cannot change the language.')
    })
    fetchMock.mockImplementation(async () => jsonResponse(200, {}))

    await expect(service.load(makeState(SESSION, 1))).resolves.toBeUndefined()
    await expect(service.load(makeState(SESSION, 2))).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('stops waiting for a context that does not answer, and names no application', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const aborted = AbortSignal.abort()
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(aborted)
    fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
      init.signal?.throwIfAborted()
      return jsonResponse(200, { client: { id: 'acme', display_name: 'Acme' } })
    })

    await service.load(makeState(SESSION, 1))

    expect(timeout).toHaveBeenCalledOnce()
    expect(fetchMock.mock.calls[0]![1].signal).toBe(aborted)
    expect(useSessionContext(pinia).client).toBeUndefined()
  })

  it('names no application where the context cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockResolvedValue(jsonResponse(500, { error_code: 'unknown' }))

    await service.load(makeState(SESSION, 1))

    expect(useSessionContext(pinia).client).toBeUndefined()
    expect(i18n.global.locale.value).toBe('en')
  })

  it('names no application where the context cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockResolvedValue(
      new Response('<html></html>', { headers: { 'Content-Type': 'application/json' } })
    )

    await service.load(makeState(SESSION, 1))

    expect(useSessionContext(pinia).client).toBeUndefined()
  })

  describe('in a browser that cannot use a passkey', () => {
    const isUpdate = (call: unknown[]) => (call[1] as RequestInit).method === 'PATCH'

    beforeEach(() => {
      stubPasskeyBrowser(false)
    })

    it('tells the server so, with the state of the session', async () => {
      fetchMock.mockImplementation(async () => jsonResponse(200, {}))
      const state = makeState(SESSION, 1)

      await service.load(state)

      const [url, init] = fetchMock.mock.calls.find(isUpdate)!
      expect(new URL(url).pathname).toBe('/api/v1/flow/context')
      expect(JSON.parse(init.body)).toEqual({ passkey: false })
      expect((init.headers as Headers).get('Authorization')).toBe(`State ${state}`)
    })

    it('tells it once for a session', async () => {
      fetchMock.mockImplementation(async () => jsonResponse(200, {}))

      await service.load(makeState(SESSION, 1))
      await service.load(makeState(SESSION, 2))

      expect(fetchMock.mock.calls.filter(isUpdate)).toHaveLength(1)
    })

    it('waits for the server to hear it before the page is drawn', async () => {
      let answerUpdate: (response: Response) => void = () => {}
      fetchMock.mockImplementation((_url: string, init: RequestInit) =>
        init.method === 'PATCH'
          ? new Promise<Response>((resolve) => (answerUpdate = resolve))
          : Promise.resolve(jsonResponse(200, {}))
      )
      let loaded = false

      const load = service.load(makeState(SESSION, 1)).then(() => (loaded = true))
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(loaded).toBe(false)
      answerUpdate(jsonResponse(200, {}))
      await load

      expect(loaded).toBe(true)
    })

    it('tells it again on the next page where the server failed to hear it', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      fetchMock.mockImplementation(async (_url: string, init: RequestInit) =>
        init.method === 'PATCH'
          ? jsonResponse(500, { error_code: 'unknown' })
          : jsonResponse(200, {})
      )

      await service.load(makeState(SESSION, 1))
      await service.load(makeState(SESSION, 2))

      expect(fetchMock.mock.calls.filter(isUpdate)).toHaveLength(2)
    })

    it('does not tell it again where the server refused it', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      fetchMock.mockImplementation(async (_url: string, init: RequestInit) =>
        init.method === 'PATCH'
          ? jsonResponse(400, { error_code: 'ctrl.flow.not_ongoing' })
          : jsonResponse(200, {})
      )

      await expect(service.load(makeState(SESSION, 1))).resolves.toBeUndefined()
      await service.load(makeState(SESSION, 2))

      expect(fetchMock.mock.calls.filter(isUpdate)).toHaveLength(1)
    })
  })
})
