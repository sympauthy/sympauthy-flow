import type { NamedValue } from 'vue-i18n'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'
import { SA_MESSAGES_EN } from '@sympauthy/design'
import { chooseLocale } from '@/utils/LocaleUtils'

/** The language the pages draw in where none of the person's is translated. */
const FALLBACK_LOCALE = 'en'

/** The languages the pages are translated in, before the instance drawing them exists. */
const LOCALES = Object.keys(messages ?? {})

/** Return the languages the browser asks for, most preferred first. */
function getNavigatorLanguages(): ReadonlyArray<string> {
  if (navigator.languages && navigator.languages.length) {
    return navigator.languages
  }
  // @ts-expect-error navigator.userLanguage and navigator.browserLanguage are non-standard
  const language = navigator.language || navigator.userLanguage || navigator.browserLanguage
  return language ? [language] : []
}

export const i18n = createI18n({
  // The plugin builds vue-i18n without its legacy API, which a legacy instance would need.
  legacy: false,
  locale: chooseLocale(getNavigatorLanguages(), LOCALES, FALLBACK_LOCALE),
  fallbackLocale: FALLBACK_LOCALE,
  messages: messages,

  // Remove warning when translation is missing
  fallbackWarn: false,
  missingWarn: false
})

/** Return the language the pages draw in, which every call to the server says. */
export function getLocale(): string {
  return i18n.global.locale.value
}

/**
 * Draw the pages in the first of the languages the client asked for that they translate, ahead of
 * the browser's own, or in English where none is.
 */
export function applyUiLocales(uiLocales: ReadonlyArray<string>) {
  // Read from the instance rather than from LOCALES, so that a locale added to it later counts too.
  i18n.global.locale.value = chooseLocale(
    [...uiLocales, ...getNavigatorLanguages()],
    i18n.global.availableLocales,
    FALLBACK_LOCALE
  )
}

// The words the design system's components say the same on every screen, under `sa`.
// English is the only language the flow holds, so it is the only one they are added to.
i18n.global.mergeLocaleMessage('en', SA_MESSAGES_EN)

export function translateMessage(messageKey: string, values?: NamedValue): string {
  if (!values) {
    values = {}
  }
  const { t } = i18n.global
  return t(messageKey, values)
}

export function translateListMessage(messageKey: string, values: Array<unknown>): string {
  const { t } = i18n.global
  return t(messageKey, values)
}

/** Translate a message worded by a number, which is given to it as `{count}`. */
export function translatePluralMessage(messageKey: string, count: number): string {
  const { t } = i18n.global
  return t(messageKey, { count }, count)
}
