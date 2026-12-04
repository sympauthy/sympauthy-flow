import { describe, expect, it } from 'vitest'
import { formatTotpKey } from '@/utils/TotpUtils'

describe('formatTotpKey', () => {
  it('groups a key by four characters', () => {
    expect(formatTotpKey('UAQX44JJOWZXB6O4BAHI7WENHIRQJ6Q5')).toBe(
      'UAQX 44JJ OWZX B6O4 BAHI 7WEN HIRQ J6Q5'
    )
  })

  it('leaves the last group shorter when the key does not fill it', () => {
    expect(formatTotpKey('UAQX44JJOW')).toBe('UAQX 44JJ OW')
  })

  it('groups again a key that already has spaces', () => {
    expect(formatTotpKey('UA QX44 JJ')).toBe('UAQX 44JJ')
  })

  it('draws nothing for an empty key', () => {
    expect(formatTotpKey('')).toBe('')
  })
})
