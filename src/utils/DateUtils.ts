/**
 * A date as the person enters it, a part at a time, each as typed: the day and the year are typed,
 * and the month is picked, as `01` to `12`, or empty while none is.
 */
export interface DateParts {
  day: string
  month: string
  year: string
}

/** What is wrong with a date a person entered, or `empty` where they entered none of it. */
export type DateError = 'empty' | 'incomplete' | 'year' | 'invalid'

/** A date as a claim holds it, `YYYY-MM-DD`, each part as long as the person may write it. */
const ISO_DATE = /^(\d+)-(\d{1,2})-(\d{1,2})$/

/** A year alone, which OpenID Connect allows a birthdate to be. */
const YEAR = /^\d{4}$/

const EMPTY_PARTS: DateParts = { day: '', month: '', year: '' }

/**
 * Return the parts of a date field's value: the date a claim holds, as `1815-12-09`, the year
 * alone, as `1815`, the parts themselves, or none of them for an empty value or one that is no date.
 */
export function toDateParts(value: unknown): DateParts {
  if (typeof value === 'object' && value !== null) {
    return { ...EMPTY_PARTS, ...(value as Partial<DateParts>) }
  }
  if (typeof value === 'string' && YEAR.test(value)) {
    return { ...EMPTY_PARTS, year: value }
  }
  const match = typeof value === 'string' ? ISO_DATE.exec(value) : null
  if (!match) {
    return { ...EMPTY_PARTS }
  }
  const [, year = '', month = '', day = ''] = match
  return { day: String(Number(day)), month: month.padStart(2, '0'), year }
}

/**
 * Return the value a date field holds for its [parts]: an empty text where none is entered, the
 * date as a claim holds it, `YYYY-MM-DD`, where they make a real one, and the parts themselves
 * otherwise, for the field's check to say what is wrong with them.
 */
export function fromDateParts(parts: DateParts): string | DateParts {
  const error = getDatePartsError(parts)
  if (error === 'empty') {
    return ''
  }
  if (error !== undefined) {
    return { ...parts }
  }
  return `${parts.year.trim()}-${parts.month.trim()}-${parts.day.trim().padStart(2, '0')}`
}

/** Return whether two values of a date field stand for the same parts. */
export function isSameDateValue(a: unknown, b: unknown): boolean {
  if (typeof a === 'string' || typeof b === 'string' || a == null || b == null) {
    return (a ?? '') === (b ?? '')
  }
  const partsA = toDateParts(a)
  const partsB = toDateParts(b)
  return partsA.day === partsB.day && partsA.month === partsB.month && partsA.year === partsB.year
}

/**
 * Return what is wrong with the value of a date field, or undefined where it is a real date. A year
 * alone misses its day and month, and any other text not written `YYYY-MM-DD` is no real date.
 */
export function getDateError(value: unknown): DateError | undefined {
  if (value == null || value === '') {
    return 'empty'
  }
  if (typeof value === 'string' && !ISO_DATE.test(value) && !YEAR.test(value)) {
    return 'invalid'
  }
  return getDatePartsError(toDateParts(value))
}

function getDatePartsError(parts: DateParts): DateError | undefined {
  const day = parts.day.trim()
  const month = parts.month.trim()
  const year = parts.year.trim()
  const entered = [day, month, year].filter((part) => part !== '').length
  if (entered === 0) {
    return 'empty'
  }
  if (entered < 3) {
    return 'incomplete'
  }
  if (/^\d{1,3}$/.test(year)) {
    return 'year'
  }
  if (!/^\d{4}$/.test(year) || !/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) {
    return 'invalid'
  }
  const monthNumber = Number(month)
  const dayNumber = Number(day)
  if (monthNumber < 1 || monthNumber > 12) {
    return 'invalid'
  }
  if (dayNumber < 1 || dayNumber > getDaysInMonth(Number(year), monthNumber)) {
    return 'invalid'
  }
  return undefined
}

/** Return how many days the month [month], from 1 to 12, has in the year [year]. */
function getDaysInMonth(year: number, month: number): number {
  // Set through setUTCFullYear, which reads a year under 100 as it is, where Date.UTC adds 1900.
  const date = new Date(0)
  date.setUTCFullYear(year, month, 0)
  return date.getUTCDate()
}

/** Return the name of each month in [locale], from January to December. */
export function getMonthNames(locale: string): Array<string> {
  const format = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' })
  return Array.from({ length: 12 }, (_, index) => format.format(Date.UTC(2000, index, 1)))
}
