import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { BackApi } from '@/client/api/BackApi'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })
}

describe('BackApi', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.stubGlobal('document', {
      location: {
        protocol: 'https:',
        host: 'auth.example.com',
        href: 'https://auth.example.com/claims/validate?media=email&state=abc',
        search: '?media=email&state=abc'
      }
    })
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts the back_url as it was given, with the state as every flow POST sends it', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { redirect_url: 'https://auth.example.com/claims/edit?state=abc' })
    )

    const response = await new BackApi(createPinia()).goBack(
      'https://auth.example.com/api/v1/flow/back?page=claims_validation&state=abc'
    )

    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://auth.example.com/api/v1/flow/back?page=claims_validation&state=abc')
    expect(init.method).toBe('post')
    expect((init.headers as Headers).get('Authorization')).toBe('State abc')
    expect(response).toBeInstanceOf(SuccessApiResponse)
    expect((response as SuccessApiResponse<{ redirect_url: string }>).content.redirect_url).toBe(
      'https://auth.example.com/claims/edit?state=abc'
    )
  })
})
