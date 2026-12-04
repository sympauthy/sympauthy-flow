import { defineStore } from 'pinia'
import { ref } from 'vue'
import { Temporal } from '@js-temporal/polyfill'

/**
 * The device's time in milliseconds, by a clock that only moves forward: a correction of the
 * device's clock, by the person or by its time synchronization, does not move it.
 */
const deviceNowInMs = () => performance.timeOrigin + performance.now()

/**
 * The server's clock, as the `Date` header of its responses tells it: the dates the server publishes,
 * such as a `resend_date`, are reached by its clock, which the device's may be ahead of or behind.
 */
export const useServerClock = defineStore('serverClock', () => {
  /** How far the server's clock is ahead of the device's; absent until a response tells. */
  const offsetInMs = ref<number>()

  /**
   * Learn the server's clock from the `Date` header of [response].
   *
   * The header is truncated to the second and written before the response travelled: the server's
   * clock is at least that far ahead. The furthest a response has told is kept, so that a countdown
   * measured against it never ends before the server's own, and never goes back up as a slower
   * response arrives.
   *
   * A response that failed is not read: a gateway answering for the server writes its own clock.
   */
  const record = (response: Response) => {
    if (!response.ok) {
      return
    }
    const date = response.headers.get('Date')
    if (date === null) {
      return
    }
    const dateInMs = Date.parse(date)
    if (Number.isNaN(dateInMs)) {
      return
    }
    // A response a cache kept was dated when the server wrote it, as long ago as its `Age`.
    const ageInS = Number.parseInt(response.headers.get('Age') ?? '0', 10)
    const ageInMs = Number.isNaN(ageInS) ? 0 : ageInS * 1000
    const sample = dateInMs + ageInMs - deviceNowInMs()
    offsetInMs.value = offsetInMs.value === undefined ? sample : Math.max(offsetInMs.value, sample)
  }

  /**
   * The server's date and time now, in UTC, without offset, as the server gives its dates; the
   * device's until a response tells the server's.
   */
  const now = (): Temporal.PlainDateTime => {
    const nowInMs = offsetInMs.value === undefined ? Date.now() : deviceNowInMs() + offsetInMs.value
    return Temporal.Instant.fromEpochMilliseconds(Math.floor(nowInMs))
      .toZonedDateTimeISO('UTC')
      .toPlainDateTime()
  }

  return { offsetInMs, record, now }
})
