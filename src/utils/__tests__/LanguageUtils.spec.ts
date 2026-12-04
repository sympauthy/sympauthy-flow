import { describe, expect, it } from 'vitest'
import { toLanguageOptions } from '@/utils/LanguageUtils'

describe('toLanguageOptions', () => {
  const locales = [
    { id: 'de', name: 'Deutsch' },
    { id: 'en', name: 'English' },
    { id: 'fr', name: 'français' }
  ]

  it('names each language in its own language, with its tag beside it', () => {
    expect(toLanguageOptions(locales, undefined)).toEqual([
      { value: 'de', label: 'Deutsch', meta: 'de' },
      { value: 'en', label: 'English', meta: 'en' },
      { value: 'fr', label: 'français', meta: 'fr' }
    ])
  })

  it('lists a chosen tag the list does not hold where it sorts, named by its tag', () => {
    expect(toLanguageOptions(locales, 'en-US').map((it) => it.label)).toEqual([
      'Deutsch',
      'English',
      'en-US',
      'français'
    ])
    expect(toLanguageOptions(locales, 'zh').at(-1)).toEqual({ value: 'zh', label: 'zh' })
  })
})
