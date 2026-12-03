import type { SaListboxOption } from '@sympauthy/design'
import type { TimeZoneResource } from '@/client/model/TimeZoneResource'

// The IANA names write a space as an underscore: a person reads and searches "New York".
const toWords = (value: string) => value.replaceAll('_', ' ')

/**
 * The option a time zone is listed as: its city, as "New York", followed by the regions its IANA
 * name puts it in, as "America", under the heading of the first of them, and with its offset.
 * A name with no region, as "UTC", is listed as it is, under no heading.
 */
export function toTimeZoneOption(timeZone: Pick<TimeZoneResource, 'id'> & { offset?: string }) {
  const parts = timeZone.id.split('/')
  const regions = parts.slice(0, -1).map(toWords)
  const option: SaListboxOption = {
    value: timeZone.id,
    label: toWords(parts[parts.length - 1] ?? timeZone.id),
    meta: timeZone.offset
  }
  if (regions.length > 0) {
    option.secondary = regions.join(' / ')
    option.groupLabel = regions[0]
  }
  return option
}

/**
 * The options of the time zones, grouped by the heading they sit under, since the list draws a
 * heading each time it changes. The time zones under no heading come first, and each group is sorted
 * by city.
 */
export function toTimeZoneOptions(timeZones: Array<TimeZoneResource>): Array<SaListboxOption> {
  return timeZones
    .map(toTimeZoneOption)
    .sort(
      (a, b) =>
        (a.groupLabel ?? '').localeCompare(b.groupLabel ?? '') || a.label.localeCompare(b.label)
    )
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
