import { Temporal } from '@js-temporal/polyfill'
import Duration = Temporal.Duration

/**
 * Convert a duration to a human-readable string.
 * @param duration
 * @example
 * formatToHumanReadable(Duration.from({ hours: 30, minutes: 10, seconds: 20 })) // "30h 10mn 20s"
 * formatToHumanReadable(Duration.from({ minutes: 2, seconds: 1 })) // "2mn 1s"
 * formatToHumanReadable(Duration.from({ seconds: 10 })) // "10s"
 */
export const formatToHumanReadable = (duration: Duration) => {
  const parts: string[] = []

  const hours = Math.floor(Math.abs(duration.total('hours')))
  const minutes = Math.floor(Math.abs(duration.total('minutes'))) % 60
  const seconds = Math.floor(Math.abs(duration.total('seconds'))) % 60

  if (hours > 0) {
    parts.push(`${hours}h`)
  }
  if (minutes > 0) {
    parts.push(`${minutes}mn`)
  }
  if (seconds > 0 || parts.length === 0) {
    parts.push(`${seconds}s`)
  }

  return parts.join(' ')
}

/**
 * Format the time left before a countdown ends as a clock: minutes and seconds, then hours, minutes
 * and seconds from an hour on. Rounded up to the second, so that it never reads "0:00" before the
 * countdown has ended.
 * @param duration
 * @example
 * formatToCountdown(Duration.from({ seconds: 58 })) // "0:58"
 * formatToCountdown(Duration.from({ minutes: 1, seconds: 5 })) // "1:05"
 * formatToCountdown(Duration.from({ hours: 1, minutes: 15 })) // "1:15:00"
 */
export const formatToCountdown = (duration: Duration) => {
  const totalSeconds = Math.ceil(Math.abs(duration.total('seconds')))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor(totalSeconds / 60) % 60
  const seconds = totalSeconds % 60

  const pad = (value: number) => value.toString().padStart(2, '0')
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`
  }
  return `${minutes}:${pad(seconds)}`
}

/**
 * Return the duration left from now until the provided date, in UTC.
 * Return undefined if there is no date or if the date is already reached.
 * @param date A date and time in UTC, without offset, as the server gives a `resend_date`.
 * @param now The date and time now in UTC, by the clock that reaches the date: the server's for its
 * dates, which the device's may be ahead of or behind.
 */
export const getDurationUntil = (
  date: string | undefined,
  now: Temporal.PlainDateTime
): Duration | undefined => {
  if (date === undefined) {
    return undefined
  }
  const duration = Temporal.PlainDateTime.from(date).since(now)
  if (duration.sign <= 0) {
    return undefined
  }
  return duration
}
