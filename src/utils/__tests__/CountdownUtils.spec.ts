import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useCountdownTo } from '@/utils/CountdownUtils'
import { useServerClock } from '@/stores/ServerClockStore'

describe('useCountdownTo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'performance', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(Date.parse('2026-01-01T10:00:00.000Z'))
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // Counts down in a scope of its own, as a component's.
  const countDownTo = (date: string | undefined) => {
    const scope = effectScope()
    const dateRef = ref(date)
    const timeLeft = scope.run(() => useCountdownTo(dateRef))!
    return { scope, date: dateRef, timeLeft }
  }

  it('returns nothing without a date, or once it is reached', () => {
    expect(countDownTo(undefined).timeLeft.value).toBeUndefined()
    expect(countDownTo('2026-01-01T10:00:00').timeLeft.value).toBeUndefined()
  })

  it('counts down every second, and stops once the date is reached', () => {
    const { timeLeft } = countDownTo('2026-01-01T10:00:02')
    expect(timeLeft.value?.total('seconds')).toBe(2)

    vi.advanceTimersByTime(1000)
    expect(timeLeft.value?.total('seconds')).toBe(1)

    vi.advanceTimersByTime(1000)
    expect(timeLeft.value).toBeUndefined()
    expect(vi.getTimerCount()).toBe(0)
  })

  it("counts down by the server's clock", () => {
    // The server's clock runs five minutes behind the device's.
    useServerClock().record(
      new Response(null, { headers: { Date: 'Thu, 01 Jan 2026 09:55:00 GMT' } })
    )

    const { timeLeft } = countDownTo('2026-01-01T09:56:00')

    expect(timeLeft.value?.total('seconds')).toBe(60)
  })

  it('starts again when the date changes', async () => {
    const { date, timeLeft } = countDownTo('2026-01-01T10:00:01')
    vi.advanceTimersByTime(1000)
    expect(timeLeft.value).toBeUndefined()

    date.value = '2026-01-01T10:01:01'
    await nextTick()
    expect(timeLeft.value?.total('seconds')).toBe(60)

    vi.advanceTimersByTime(1000)
    expect(timeLeft.value?.total('seconds')).toBe(59)
  })

  it('stops with the scope that started it, and starts nothing for a date set afterwards', async () => {
    const { scope, date } = countDownTo('2026-01-01T10:01:00')
    expect(vi.getTimerCount()).toBe(1)

    scope.stop()
    expect(vi.getTimerCount()).toBe(0)

    date.value = '2026-01-01T10:02:00'
    await nextTick()
    expect(vi.getTimerCount()).toBe(0)
  })
})
