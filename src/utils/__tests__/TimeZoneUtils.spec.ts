import { describe, expect, it } from 'vitest'
import {
  findTimeZoneOption,
  getTimeZoneOffset,
  insertTimeZoneOption,
  toTimeZoneOption,
  toTimeZoneOptions
} from '@/utils/TimeZoneUtils'

const OTHER = 'Other'
const collator = new Intl.Collator('en')

describe('toTimeZoneOption', () => {
  it('lists the time zone of a place by its city, under its area, followed by its full name', () => {
    expect(toTimeZoneOption({ id: 'America/New_York', offset: '-05:00' }, OTHER)).toEqual({
      value: 'America/New_York',
      label: 'New York',
      secondary: 'America/New_York',
      groupLabel: 'America',
      meta: '-05:00'
    })
  })

  it('names a city filed under a country of its area by the city alone', () => {
    expect(
      toTimeZoneOption({ id: 'America/Argentina/Buenos_Aires', offset: '-03:00' }, OTHER)
    ).toEqual({
      value: 'America/Argentina/Buenos_Aires',
      label: 'Buenos Aires',
      secondary: 'America/Argentina/Buenos_Aires',
      groupLabel: 'America',
      meta: '-03:00'
    })
  })

  it('lists a name of no place whole, under the other heading', () => {
    expect(toTimeZoneOption({ id: 'US/Eastern', offset: '-05:00' }, OTHER)).toEqual({
      value: 'US/Eastern',
      label: 'US/Eastern',
      groupLabel: OTHER,
      meta: '-05:00'
    })
    expect(toTimeZoneOption({ id: 'UTC' }, OTHER)).toEqual({
      value: 'UTC',
      label: 'UTC',
      groupLabel: OTHER
    })
  })

  it('lists a name ending with a slash whole rather than with an empty label', () => {
    expect(toTimeZoneOption({ id: 'Europe/' }, OTHER).label).toBe('Europe/')
  })
})

describe('toTimeZoneOptions', () => {
  it('lists the areas in order, each sorted by city, and the names of no place last', () => {
    const options = toTimeZoneOptions(
      [
        { id: 'Europe/Paris', offset: '+01:00' },
        { id: 'UTC', offset: '+00:00' },
        { id: 'America/Sao_Paulo', offset: '-03:00' },
        { id: 'CET', offset: '+01:00' },
        { id: 'Europe/London', offset: '+00:00' },
        { id: 'America/Argentina/Buenos_Aires', offset: '-03:00' }
      ],
      OTHER,
      collator
    )
    expect(options.map((it) => it.value)).toEqual([
      'America/Argentina/Buenos_Aires',
      'America/Sao_Paulo',
      'Europe/London',
      'Europe/Paris',
      'CET',
      'UTC'
    ])
  })
})

describe('insertTimeZoneOption', () => {
  const options = toTimeZoneOptions(
    [
      { id: 'America/Sao_Paulo', offset: '-03:00' },
      { id: 'Europe/London', offset: '+00:00' },
      { id: 'UTC', offset: '+00:00' }
    ],
    OTHER,
    collator
  )

  it('puts the option at its place among the others', () => {
    const option = toTimeZoneOption({ id: 'Europe/Berlin' }, OTHER)
    expect(insertTimeZoneOption(options, option, collator).map((it) => it.value)).toEqual([
      'America/Sao_Paulo',
      'Europe/Berlin',
      'Europe/London',
      'UTC'
    ])
  })

  it('puts an option after every other at the end', () => {
    const option = toTimeZoneOption({ id: 'Zulu' }, OTHER)
    expect(insertTimeZoneOption(options, option, collator).at(-1)?.value).toBe('Zulu')
  })
})

describe('getTimeZoneOffset', () => {
  it('writes the offset as the server does, following daylight saving time', () => {
    expect(getTimeZoneOffset('Europe/Paris', new Date('2026-01-15T12:00:00Z'))).toBe('+01:00')
    expect(getTimeZoneOffset('Europe/Paris', new Date('2026-07-15T12:00:00Z'))).toBe('+02:00')
    expect(getTimeZoneOffset('Asia/Kolkata', new Date('2026-01-15T12:00:00Z'))).toBe('+05:30')
    expect(getTimeZoneOffset('America/New_York', new Date('2026-01-15T12:00:00Z'))).toBe('-05:00')
  })

  it('writes UTC as a zero offset', () => {
    expect(getTimeZoneOffset('UTC')).toBe('+00:00')
  })

  it('knows no offset for a name the browser does not know', () => {
    expect(getTimeZoneOffset('Nowhere/Nothing')).toBeUndefined()
  })
})

describe('findTimeZoneOption', () => {
  const options = toTimeZoneOptions(
    [
      { id: 'Asia/Kolkata', offset: '+05:30' },
      { id: 'Europe/Kiev', offset: '+02:00' },
      { id: 'Europe/Paris', offset: '+01:00' }
    ],
    OTHER,
    collator
  )

  it('finds a time zone listed under its own name', () => {
    expect(findTimeZoneOption(options, 'Europe/Paris')).toBe('Europe/Paris')
  })

  it('finds a time zone listed under another of its names, older or newer', () => {
    expect(findTimeZoneOption(options, 'Asia/Calcutta')).toBe('Asia/Kolkata')
    expect(findTimeZoneOption(options, 'Europe/Kyiv')).toBe('Europe/Kiev')
  })

  it('finds nothing for a time zone the list lacks, or no time zone', () => {
    expect(findTimeZoneOption(options, 'America/New_York')).toBeUndefined()
    expect(findTimeZoneOption(options, 'Nowhere/Nothing')).toBeUndefined()
    expect(findTimeZoneOption(options, undefined)).toBeUndefined()
  })
})
