import type { SaListboxOption } from '@sympauthy/design'
import type { LocaleResource } from '@/client/model/LocaleResource'

/** The option a language is listed as: its name in its own language, with its tag beside it. */
function toLanguageOption(locale: LocaleResource): SaListboxOption {
  return { value: locale.id, label: locale.name, meta: locale.id }
}

/**
 * The options of the languages, in the order the server answers them, which is by tag. A [chosen]
 * tag the list does not hold, as one the account holds, is listed where its tag sorts and named by
 * its tag, so that the field shows it and keeps it.
 */
export function toLanguageOptions(
  locales: Array<LocaleResource>,
  chosen: string | undefined
): Array<SaListboxOption> {
  const options = locales.map(toLanguageOption)
  if (!chosen || locales.some((it) => it.id === chosen)) {
    return options
  }
  const option = { value: chosen, label: chosen }
  // The server sorts its tags as text, code unit by code unit, as `>` compares them.
  const index = options.findIndex((it) => it.value > chosen)
  return index < 0
    ? [...options, option]
    : [...options.slice(0, index), option, ...options.slice(index)]
}
