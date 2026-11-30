import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, type Pinia } from 'pinia'
import { ContextApi } from '@/client/api/ContextApi'
import { SessionContextService } from '@/services/SessionContextService'
import { useSessionContext } from '@/stores/SessionContextStore'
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

  beforeEach(() => {
    vi.stubGlobal('document', { location: { protocol: 'https:', host: 'auth.example.com' } })
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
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

  it('draws in English where none of the languages asked for is translated', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ui_locales: ['fr-CA', 'de'] }))

    await service.load(makeState(SESSION, 1))

    expect(i18n.global.locale).toBe('en')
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

  it('names no application where the context cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockResolvedValue(jsonResponse(500, { error_code: 'unknown' }))

    await service.load(makeState(SESSION, 1))

    expect(useSessionContext(pinia).client).toBeUndefined()
    expect(i18n.global.locale).toBe('en')
  })

  it('names no application where the context cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockResolvedValue(
      new Response('<html></html>', { headers: { 'Content-Type': 'application/json' } })
    )

    await service.load(makeState(SESSION, 1))

    expect(useSessionContext(pinia).client).toBeUndefined()
  })
})
