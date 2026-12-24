import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import type { JSONSchemaType } from 'ajv'
import { AbstractApi } from '@/client/AbstractApi'
import { ErrorApiResponse } from '@/client/ErrorApiResponse'

const schema: JSONSchemaType<{ redirect_url: string }> = {
  type: 'object',
  properties: { redirect_url: { type: 'string' } },
  required: ['redirect_url']
}

const gatewayPage = '<html><body><h1>502 Bad Gateway</h1></body></html>'

function htmlSentAsJson(status: number): Response {
  return new Response(gatewayPage, { status, headers: { 'Content-Type': 'application/json' } })
}

describe('AbstractApi', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.stubGlobal('document', {
      location: {
        protocol: 'https:',
        host: 'auth.example.com',
        href: 'https://auth.example.com/sign-in?state=abc',
        search: '?state=abc'
      }
    })
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('answers an error, rather than rejecting, for a success whose body is not JSON', async () => {
    fetchMock.mockResolvedValue(htmlSentAsJson(200))

    const response = await new AbstractApi(createPinia()).get({
      path: '/api/v1/flow/sign-in',
      authenticated: true,
      schema
    })

    expect(response).toBeInstanceOf(ErrorApiResponse)
    expect((response as ErrorApiResponse).errorCode).toBe('api.unknown')
  })

  it('answers an error with its response for a failure whose body is not JSON', async () => {
    fetchMock.mockResolvedValue(htmlSentAsJson(502))

    const response = await new AbstractApi(createPinia()).post({
      path: '/api/v1/flow/sign-in',
      authenticated: true,
      body: {},
      schema
    })

    expect(response).toBeInstanceOf(ErrorApiResponse)
    expect((response as ErrorApiResponse).errorCode).toBe('api.unknown')
    expect((response as ErrorApiResponse).response?.status).toBe(502)
  })

  it('answers an error, rather than rejecting, for a body cut short while it is read', async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"redirect_'))
        controller.error(new DOMException('The operation timed out.', 'TimeoutError'))
      }
    })
    fetchMock.mockResolvedValue(
      new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } })
    )

    const response = await new AbstractApi(createPinia()).patch({
      path: '/api/v1/flow/context',
      authenticated: true,
      body: { passkey: false },
      timeoutInMs: 5000,
      schema
    })

    expect(response).toBeInstanceOf(ErrorApiResponse)
    expect((response as ErrorApiResponse).errorCode).toBe('api.unknown')
  })

  it('answers an error with its response for a body that is not labelled JSON', async () => {
    fetchMock.mockResolvedValue(
      new Response(gatewayPage, { status: 502, headers: { 'Content-Type': 'text/html' } })
    )

    const response = await new AbstractApi(createPinia()).get({
      path: '/api/v1/flow/sign-in',
      authenticated: true,
      schema
    })

    expect(response).toBeInstanceOf(ErrorApiResponse)
    expect((response as ErrorApiResponse).errorCode).toBe('api.unknown')
    expect((response as ErrorApiResponse).response?.status).toBe(502)
  })
})
