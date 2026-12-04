import { describe, expect, it } from 'vitest'
import {
  fromDateParts,
  getDateError,
  getMonthNames,
  isSameDateValue,
  toDateParts
} from '@/utils/DateUtils'

describe('fromDateParts', () => {
  it('holds a real date as a claim holds it', () => {
    expect(fromDateParts({ day: '9', month: '12', year: '1815' })).toBe('1815-12-09')
  })

  it('holds nothing entered as an empty text', () => {
    expect(fromDateParts({ day: '', month: '', year: ' ' })).toBe('')
  })

  it('holds the parts of a date that is not real', () => {
    expect(fromDateParts({ day: '31', month: '02', year: '2000' })).toEqual({
      day: '31',
      month: '02',
      year: '2000'
    })
  })
})

describe('toDateParts', () => {
  it('reads the parts of a date a claim holds, the day as a person types it', () => {
    expect(toDateParts('1815-12-09')).toEqual({ day: '9', month: '12', year: '1815' })
  })

  it('reads a year alone into the year', () => {
    expect(toDateParts('1990')).toEqual({ day: '', month: '', year: '1990' })
  })

  it('reads no parts from an empty value or one that is no date', () => {
    expect(toDateParts(undefined)).toEqual({ day: '', month: '', year: '' })
    expect(toDateParts('December 9')).toEqual({ day: '', month: '', year: '' })
  })
})

describe('getDateError', () => {
  it('refuses a date missing a part, a short year, then a date that does not exist', () => {
    expect(getDateError({ day: '9', month: '12', year: '' })).toBe('incomplete')
    expect(getDateError({ day: '9', month: '', year: '1815' })).toBe('incomplete')
    expect(getDateError({ day: '9', month: '12', year: '99' })).toBe('year')
    expect(getDateError({ day: '31', month: '02', year: '2000' })).toBe('invalid')
    expect(getDateError({ day: 'x', month: '02', year: '2000' })).toBe('invalid')
    expect(getDateError({ day: '0', month: '02', year: '2000' })).toBe('invalid')
  })

  it('takes the 29th of February of a leap year only', () => {
    expect(getDateError({ day: '29', month: '02', year: '2000' })).toBeUndefined()
    expect(getDateError({ day: '29', month: '02', year: '1900' })).toBe('invalid')
    expect(getDateError({ day: '29', month: '02', year: '0004' })).toBeUndefined()
  })

  it('reads an empty value as empty, and a text that is not a date as no real one', () => {
    expect(getDateError('')).toBe('empty')
    expect(getDateError(undefined)).toBe('empty')
    expect(getDateError('December 9')).toBe('invalid')
    expect(getDateError('1815-12-09')).toBeUndefined()
  })

  it('asks for the rest of a date that is a year alone', () => {
    expect(getDateError('1990')).toBe('incomplete')
  })
})

describe('isSameDateValue', () => {
  it('compares the parts, whatever object holds them', () => {
    expect(
      isSameDateValue({ day: '9', month: '', year: '' }, { day: '9', month: '', year: '' })
    ).toBe(true)
    expect(isSameDateValue('1815-12-09', '1815-12-09')).toBe(true)
    expect(isSameDateValue(undefined, '')).toBe(true)
    expect(isSameDateValue('1815-12-09', { day: '9', month: '12', year: '' })).toBe(false)
  })
})

describe('getMonthNames', () => {
  it('names each month in the language given', () => {
    expect(getMonthNames('en')).toHaveLength(12)
    expect(getMonthNames('en')[11]).toBe('December')
  })
})
