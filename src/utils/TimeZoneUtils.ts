import type { SaListboxOption } from '@sympauthy/design'
import type { TimeZoneResource } from '@/client/model/TimeZoneResource'

/**
 * The areas the IANA database files the time zone of a place under, as "Europe" in "Europe/Paris",
 * in the order the list draws them.
 */
const AREAS = [
  'Africa',
  'America',
  'Antarctica',
  'Arctic',
  'Asia',
  'Atlantic',
  'Australia',
  'Europe',
  'Indian',
  'Pacific'
]

// The IANA names write a space as an underscore: a person reads "New York".
const toWords = (value: string) => value.replaceAll('_', ' ')

/**
 * The option a time zone is listed as. The time zone of a place is named by its city, as
 * "New York", under the heading of its area, as "America", and its full name follows the city, so
 * that a person who knows it finds it and two cities named alike are told apart. Any other name,
 * as "UTC", "US/Eastern" or "Etc/GMT+1", names no city: it is listed as it is, under [otherLabel],
 * so that the field shows it whole.
 */
export function toTimeZoneOption(
  timeZone: Pick<TimeZoneResource, 'id'> & { offset?: string },
  otherLabel: string
): SaListboxOption {
  const parts = timeZone.id.split('/')
  const area = parts[0] ?? ''
  if (parts.length > 1 && AREAS.includes(area)) {
    return {
      value: timeZone.id,
      label: toWords(parts.at(-1) || timeZone.id),
      secondary: timeZone.id,
      meta: timeZone.offset,
      groupLabel: area
    }
  }
  return {
    value: timeZone.id,
    label: timeZone.id,
    meta: timeZone.offset,
    groupLabel: otherLabel
  }
}

/**
 * Order two options as the list draws them: by area, the names of no place last, then by city.
 * The list draws a heading each time the heading changes, so each heading's options follow each
 * other.
 */
function compareTimeZoneOptions(a: SaListboxOption, b: SaListboxOption, collator: Intl.Collator) {
  const rank = (option: SaListboxOption) => {
    const index = AREAS.indexOf(option.groupLabel ?? '')
    return index < 0 ? AREAS.length : index
  }
  return rank(a) - rank(b) || collator.compare(a.label, b.label)
}

/** The options of the time zones, in the order the list draws them. */
export function toTimeZoneOptions(
  timeZones: Array<TimeZoneResource>,
  otherLabel: string,
  collator: Intl.Collator
): Array<SaListboxOption> {
  return timeZones
    .map((it) => toTimeZoneOption(it, otherLabel))
    .sort((a, b) => compareTimeZoneOptions(a, b, collator))
}

/** The options with one more, at its place among them, without sorting them again. */
export function insertTimeZoneOption(
  options: Array<SaListboxOption>,
  option: SaListboxOption,
  collator: Intl.Collator
): Array<SaListboxOption> {
  const index = options.findIndex((it) => compareTimeZoneOptions(option, it, collator) < 0)
  return index < 0
    ? [...options, option]
    : [...options.slice(0, index), option, ...options.slice(index)]
}

/**
 * The offset of a time zone from UTC at [date], as the server writes it: "+01:00", "-03:30".
 * Undefined for a name the browser does not know.
 */
export function getTimeZoneOffset(id: string, date = new Date()): string | undefined {
  try {
    const name = new Intl.DateTimeFormat('en', { timeZone: id, timeZoneName: 'longOffset' })
      .formatToParts(date)
      .find((it) => it.type === 'timeZoneName')?.value
    if (name === undefined) {
      return undefined
    }
    // UTC itself is written "GMT", with no offset after it.
    return name === 'GMT' ? '+00:00' : name.replace('GMT', '')
  } catch {
    return undefined
  }
}

/**
 * The name the browser resolves a time zone to, the same for every alias of one zone: "Asia/Kolkata"
 * and "Asia/Calcutta", or "US/Eastern" and "America/New_York". Undefined for a name it does not know.
 */
function resolveTimeZone(id: string): string | undefined {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: id }).resolvedOptions().timeZone
  } catch {
    return undefined
  }
}

/**
 * The value of the option naming the time zone [id], under that name or under another name of the
 * same zone: a browser may name a zone by an older name than the server's list, as "Europe/Kiev"
 * for "Europe/Kyiv", or by a newer one.
 */
export function findTimeZoneOption(
  options: Array<SaListboxOption>,
  id: string | undefined
): string | undefined {
  if (id === undefined) {
    return undefined
  }
  if (options.some((it) => it.value === id)) {
    return id
  }
  const resolved = resolveTimeZone(id)
  if (resolved === undefined) {
    return undefined
  }
  return options.find((it) => resolveTimeZone(it.value) === resolved)?.value
}

/**
 * The time zone of the person's device, as the browser names it, or undefined where it names none.
 */
export function getDeviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
  } catch {
    return undefined
  }
}
