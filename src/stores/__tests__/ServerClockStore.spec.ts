import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { useServerClock } from '@/stores/ServerClockStore'

function responseDated(date?: string): Response {
  return new Response(null, { headers: date === undefined ? {} : { Date: date } })
}

describe('useServerClock', () => {
  // The device's clock.
  const deviceNow = Date.parse('2026-01-01T10:00:00.500Z')

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(deviceNow)
  })

  afterEach(() => {
    vi.useRealTimers()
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

  it('reads the clock of the last response', () => {
    const serverClock = useServerClock(createPinia())

    serverClock.record(responseDated('Thu, 01 Jan 2026 09:55:00 GMT'))
    serverClock.record(responseDated('Thu, 01 Jan 2026 10:05:00 GMT'))

    expect(serverClock.now().toString()).toBe('2026-01-01T10:05:00')
  })

  it('keeps what it read from a response without a date, or with one it cannot read', () => {
    const serverClock = useServerClock(createPinia())

    serverClock.record(responseDated('Thu, 01 Jan 2026 09:55:00 GMT'))
    serverClock.record(responseDated())
    serverClock.record(responseDated('yesterday'))

    expect(serverClock.now().toString()).toBe('2026-01-01T09:55:00')
  })
})
