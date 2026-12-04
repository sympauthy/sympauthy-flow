import { describe, expect, it } from 'vitest'
import { chooseLocale, findLocale, lookupLocale } from '@/utils/LocaleUtils'

describe('lookupLocale', () => {
  it('matches a tag ignoring case, answering the locale as it is spelt', () => {
    expect(lookupLocale('FR', ['en', 'fr'])).toBe('fr')
    expect(lookupLocale('pt-br', ['en', 'pt-BR'])).toBe('pt-BR')
  })

  it('drops the last subtag until one matches', () => {
    expect(lookupLocale('fr-CA', ['en', 'fr'])).toBe('fr')
    expect(lookupLocale('FR-ca', ['en', 'fr'])).toBe('fr')
    expect(lookupLocale('zh-Hant-TW', ['zh-Hant', 'zh'])).toBe('zh-Hant')
  })

  it('prefers the tag as written to its language', () => {
    expect(lookupLocale('fr-CA', ['fr', 'fr-CA'])).toBe('fr-CA')
  })

  it('drops a single-letter subtag with the one after it', () => {
    expect(lookupLocale('de-CH-x-phonebk', ['de-CH-x', 'de-CH'])).toBe('de-CH')
  })

  it('matches nothing where no prefix of the tag is a locale', () => {
    expect(lookupLocale('de-CH', ['en', 'fr'])).toBeUndefined()
    expect(lookupLocale('', ['en'])).toBeUndefined()
  })

  it('matches no locale by a prefix it shares with the tag', () => {
    expect(lookupLocale('en', ['en-GB'])).toBeUndefined()
  })
})

describe('chooseLocale', () => {
  it('chooses the first tag that matches a locale', () => {
    expect(chooseLocale(['de', 'fr-CA', 'en'], ['en', 'fr'], 'en')).toBe('fr')
  })

  it('chooses an earlier tag over a later one', () => {
    expect(chooseLocale(['en', 'fr'], ['en', 'fr'], 'en')).toBe('en')
  })

  it('falls back where no tag matches', () => {
    expect(chooseLocale(['de'], ['en', 'fr'], 'en')).toBe('en')
    expect(chooseLocale([], ['en', 'fr'], 'en')).toBe('en')
  })
})

describe('findLocale', () => {
  it('answers the first locale one of the tags matches, trying them in order', () => {
    expect(findLocale(['en-GB', 'fr'], ['de', 'en', 'fr'])).toBe('en')
    expect(findLocale(['it', 'fr-FR'], ['de', 'en', 'fr'])).toBe('fr')
  })

  it('answers nothing where no tag matches', () => {
    expect(findLocale(['it'], ['de', 'en'])).toBeUndefined()
  })
})
