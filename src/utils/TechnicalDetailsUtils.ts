import { Temporal } from '@js-temporal/polyfill'

/**
 * A line of an error's technical details, which a person hands to support.
 */
export type TechnicalDetail = {
  label: string
  value: string
}

/**
 * Format the time as `2026-11-13 09:56:12 UTC`: support reads it against its logs, kept in UTC,
 * whatever time zone the person is in.
 * @param dateTime A date and time in UTC, as the server's clock gives it.
 */
export function formatUtcTime(dateTime: Temporal.PlainDateTime): string {
  return `${dateTime.toString({ smallestUnit: 'second' }).replace('T', ' ')} UTC`
}

/**
 * Format the details as they are copied, one line each, as `Label: value`.
 */
export function formatTechnicalDetails(details: Array<TechnicalDetail>): string {
  return details.map(({ label, value }) => `${label}: ${value}`).join('\n')
}
