import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { useServerClock } from '@/stores/ServerClockStore'
import { ContextApi } from '@/client/api/ContextApi'

function responseDated(date?: string, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers)
  if (date !== undefined) {
    headers.set('Date', date)
  }
  return new Response(null, { ...init, headers })
}

describe('useServerClock', () => {
  beforeEach(() => {
    // The device's clock, and the one only moving forward that the store measures time with.
    vi.useFakeTimers({ toFake: ['Date', 'performance'] })
    vi.setSystemTime(Date.parse('2026-01-01T10:00:00.500Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("reads the device's clock until a response tells the server's", () => {
    const serverClock = useServerClock(createPinia())

    expect(serverClock.now().toString()).toBe('2026-01-01T10:00:00.5')
  })

  it("reads the server's clock once a response told it, as time passes", () => {
    const serverClock = useServerClock(createPinia())

    // The server's clock runs five minutes behind the device's.
    serverClock.record(responseDated('Thu, 01 Jan 2026 09:55:00 GMT'))
    vi.advanceTimersByTime(1500)

    expect(serverClock.now().toString()).toBe('2026-01-01T09:55:01.5')
  })

  it("is not moved by a correction of the device's clock", () => {
    const serverClock = useServerClock(createPinia())

    serverClock.record(responseDated('Thu, 01 Jan 2026 09:55:00 GMT'))
    vi.setSystemTime(Date.parse('2026-01-01T09:55:00.000Z'))

    expect(serverClock.now().toString()).toBe('2026-01-01T09:55:00')
  })

  it('keeps the furthest a response told, so that a slower one does not take it back', () => {
    const serverClock = useServerClock(createPinia())

    serverClock.record(responseDated('Thu, 01 Jan 2026 09:55:00 GMT'))
    vi.advanceTimersByTime(1000)
    // Written a second ago, received now.
    serverClock.record(responseDated('Thu, 01 Jan 2026 09:55:00 GMT'))
    expect(serverClock.now().toString()).toBe('2026-01-01T09:55:01')

    serverClock.record(responseDated('Thu, 01 Jan 2026 09:55:03 GMT'))
    expect(serverClock.now().toString()).toBe('2026-01-01T09:55:03')
  })

  it('dates a response a cache kept by its age', () => {
    const serverClock = useServerClock(createPinia())

    serverClock.record(responseDated('Thu, 01 Jan 2026 09:45:00 GMT', { headers: { Age: '600' } }))

    expect(serverClock.now().toString()).toBe('2026-01-01T09:55:00')
  })

  it('keeps what it read from a response that failed, without a date, or with one it cannot read', () => {
    const serverClock = useServerClock(createPinia())

    serverClock.record(responseDated('Thu, 01 Jan 2026 09:55:00 GMT'))
    serverClock.record(responseDated('Thu, 01 Jan 2026 10:10:00 GMT', { status: 502 }))
    serverClock.record(responseDated())
    serverClock.record(responseDated('yesterday'))

    expect(serverClock.now().toString()).toBe('2026-01-01T09:55:00')
  })

  it("is told the server's clock by every response the API receives", async () => {
    const pinia = createPinia()
    vi.stubGlobal('document', { location: { protocol: 'https:', host: 'auth.example.com' } })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('{}', {
          headers: { 'Content-Type': 'application/json', Date: 'Thu, 01 Jan 2026 09:55:00 GMT' }
        })
      )
    )

    await new ContextApi(pinia).fetchContext('state')

    expect(useServerClock(pinia).now().toString()).toBe('2026-01-01T09:55:00')
  })
})
