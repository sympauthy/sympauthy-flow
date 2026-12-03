import { describe, expect, it } from 'vitest'
import { toTimeZoneOption, toTimeZoneOptions } from '@/utils/TimeZoneUtils'

describe('toTimeZoneOption', () => {
  it('lists a time zone by its city, under its region, with its offset', () => {
    expect(toTimeZoneOption({ id: 'America/New_York', offset: '-05:00' })).toEqual({
      value: 'America/New_York',
      label: 'New York',
      secondary: 'America',
      groupLabel: 'America',
      meta: '-05:00'
    })
  })

  it('names every region of a city, under the heading of the first', () => {
    expect(toTimeZoneOption({ id: 'America/Argentina/Buenos_Aires', offset: '-03:00' })).toEqual({
      value: 'America/Argentina/Buenos_Aires',
      label: 'Buenos Aires',
      secondary: 'America / Argentina',
      groupLabel: 'America',
      meta: '-03:00'
    })
  })

  it('lists a time zone with no region as it is, under no heading', () => {
    expect(toTimeZoneOption({ id: 'UTC', offset: '+00:00' })).toEqual({
      value: 'UTC',
      label: 'UTC',
      meta: '+00:00'
    })
  })
})

describe('toTimeZoneOptions', () => {
  it('lists the time zones under no heading first, then each region sorted by city', () => {
    const options = toTimeZoneOptions([
      { id: 'Europe/Paris', offset: '+01:00' },
      { id: 'America/Sao_Paulo', offset: '-03:00' },
      { id: 'UTC', offset: '+00:00' },
      { id: 'Europe/London', offset: '+00:00' },
      { id: 'America/Argentina/Buenos_Aires', offset: '-03:00' }
    ])
    expect(options.map((it) => it.value)).toEqual([
      'UTC',
      'America/Argentina/Buenos_Aires',
      'America/Sao_Paulo',
      'Europe/London',
      'Europe/Paris'
    ])
  })
})
