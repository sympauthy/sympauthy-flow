import { describe, expect, it } from 'vitest'
import { Temporal } from '@js-temporal/polyfill'
import { formatToCountdown, getDurationUntil } from '@/utils/DurationUtils'

describe('formatToCountdown', () => {
  it('reads minutes and seconds below an hour', () => {
    expect(formatToCountdown(Temporal.Duration.from({ seconds: 58 }))).toBe('0:58')
    expect(formatToCountdown(Temporal.Duration.from({ minutes: 1, seconds: 5 }))).toBe('1:05')
    expect(formatToCountdown(Temporal.Duration.from({ minutes: 59, seconds: 59 }))).toBe('59:59')
  })

  it('reads hours, minutes and seconds from an hour on', () => {
    expect(formatToCountdown(Temporal.Duration.from({ hours: 1 }))).toBe('1:00:00')
    expect(formatToCountdown(Temporal.Duration.from({ hours: 1, minutes: 15 }))).toBe('1:15:00')
    expect(formatToCountdown(Temporal.Duration.from({ hours: 30, seconds: 7 }))).toBe('30:00:07')
  })

  it('rounds up to the second, so that its last second reads "0:01"', () => {
    expect(formatToCountdown(Temporal.Duration.from({ milliseconds: 1 }))).toBe('0:01')
    expect(formatToCountdown(Temporal.Duration.from({ seconds: 58, milliseconds: 200 }))).toBe(
      '0:59'
    )
    expect(
      formatToCountdown(Temporal.Duration.from({ minutes: 59, seconds: 59, milliseconds: 1 }))
    ).toBe('1:00:00')
  })
})

describe('getDurationUntil', () => {
  const now = Temporal.PlainDateTime.from('2026-01-01T10:42:30')

  it('returns nothing without a date', () => {
    expect(getDurationUntil(undefined, now)).toBeUndefined()
  })

  it('returns nothing once the date is reached', () => {
    expect(getDurationUntil('2026-01-01T10:42:29', now)).toBeUndefined()
    expect(getDurationUntil('2026-01-01T10:42:30', now)).toBeUndefined()
  })

  it('returns the time left from now until a date to come', () => {
    expect(getDurationUntil('2026-01-01T10:43:30', now)?.total('seconds')).toBe(60)
  })
})
