import { defineStore } from 'pinia'
import { Temporal } from '@js-temporal/polyfill'

/**
 * The server's clock, as the `Date` header of its responses tells it: the dates the server publishes,
 * such as a `resend_date`, are reached by its clock, which the device's may be ahead of or behind.
 */
export const useServerClock = defineStore('serverClock', () => {
  // How far the server's clock is ahead of the device's; the device's own clock until a response tells.
  let offsetInMs = 0

  /**
   * Learn the server's clock from the `Date` header of [response], received at [receivedAtInMs].
   *
   * The header is truncated to the second and written before the response travelled: the server's
   * clock is at least that far ahead, so that a countdown measured against it never ends before the
   * server's own.
   */
  const record = (response: Response, receivedAtInMs: number = Date.now()) => {
    const date = response.headers.get('Date')
    if (date === null) {
      return
    }
    const dateInMs = Date.parse(date)
    if (Number.isNaN(dateInMs)) {
      return
    }
    offsetInMs = dateInMs - receivedAtInMs
  }

  /**
   * The server's date and time now, in UTC, without offset, as the server gives its dates.
   */
  const now = (): Temporal.PlainDateTime =>
    Temporal.Instant.fromEpochMilliseconds(Date.now() + offsetInMs)
      .toZonedDateTimeISO('UTC')
      .toPlainDateTime()

  return { record, now }
})
