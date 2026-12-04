/**
 * Return the locale among [locales] that [tag] matches, or undefined when it matches none.
 *
 * A tag is matched as the lookup of RFC 4647 §3.4 matches it: ignoring case, and dropping its last
 * subtag until one matches, so that `fr-CA` matches `fr` where there is no `fr-CA`. A single-letter
 * subtag, such as the `x` of a private use, is dropped with the one before it rather than alone.
 */
export function lookupLocale(tag: string, locales: ReadonlyArray<string>): string | undefined {
  let range = tag.trim().toLowerCase()
  while (range.length > 0) {
    const match = locales.find((locale) => locale.toLowerCase() === range)
    if (match !== undefined) {
      return match
    }
    let end = range.lastIndexOf('-')
    if (end < 0) {
      return undefined
    }
    if (end >= 2 && range[end - 2] === '-') {
      end -= 2
    }
    range = range.slice(0, end)
  }
  return undefined
}

/**
 * Return the first locale among [locales] that one of [tags] matches, trying them in order, or
 * undefined when none matches.
 */
export function findLocale(
  tags: ReadonlyArray<string>,
  locales: ReadonlyArray<string>
): string | undefined {
  for (const tag of tags) {
    const locale = lookupLocale(tag, locales)
    if (locale !== undefined) {
      return locale
    }
  }
  return undefined
}

/**
 * Return the first locale among [locales] that one of [tags] matches, trying them in order, or
 * [fallback] when none matches.
 */
export function chooseLocale(
  tags: ReadonlyArray<string>,
  locales: ReadonlyArray<string>,
  fallback: string
): string {
  return findLocale(tags, locales) ?? fallback
}

/** Return the languages the browser asks for, most preferred first. */
export function getBrowserLanguages(): ReadonlyArray<string> {
  if (navigator.languages && navigator.languages.length) {
    return navigator.languages
  }
  // @ts-expect-error navigator.userLanguage and navigator.browserLanguage are non-standard
  const language = navigator.language || navigator.userLanguage || navigator.browserLanguage
  return language ? [language] : []
}
