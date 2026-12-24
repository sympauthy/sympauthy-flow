import { describe, expect, it } from 'vitest'
import {
  chosenPasswordSchema,
  isEmailAddress,
  isPhoneNumber,
  notBlankString
} from '@/utils/ValidationUtils'
import { errorOf } from '@/__tests__/ValidationHelpers'

describe('isEmailAddress', () => {
  it('accepts one @ between two parts', () => {
    expect(isEmailAddress('someone@example.com')).toBe(true)
    expect(isEmailAddress('  someone@example.com  ')).toBe(true)
    expect(isEmailAddress('a@b')).toBe(true)
  })

  it('refuses a value without exactly one @', () => {
    expect(isEmailAddress('not-an-email')).toBe(false)
    expect(isEmailAddress('a@b@c')).toBe(false)
  })

  it('refuses an empty or blank part', () => {
    expect(isEmailAddress('@example.com')).toBe(false)
    expect(isEmailAddress('someone@')).toBe(false)
    expect(isEmailAddress('someone@   ')).toBe(false)
    expect(isEmailAddress('   ')).toBe(false)
  })
})

describe('isPhoneNumber', () => {
  it('accepts a + followed by up to 15 digits, as the server does', () => {
    expect(isPhoneNumber('+33612345678')).toBe(true)
    expect(isPhoneNumber('+5')).toBe(true)
    expect(isPhoneNumber('+123456789012345')).toBe(true)
  })

  it('sets the whitespace around the value aside', () => {
    expect(isPhoneNumber('  +33612345678 ')).toBe(true)
  })

  it('refuses a number without its +, with spaces or punctuation, or too long', () => {
    expect(isPhoneNumber('0612345678')).toBe(false)
    expect(isPhoneNumber('+33 6 12 34 56 78')).toBe(false)
    expect(isPhoneNumber('+1 (555) 123-4567')).toBe(false)
    expect(isPhoneNumber('+1234567890123456')).toBe(false)
    expect(isPhoneNumber('+')).toBe(false)
  })
})

describe('notBlankString', () => {
  const schema = notBlankString('Fill in this field')

  it('refuses an empty or blank value with its error', () => {
    expect(errorOf(schema, undefined)).toBe('Fill in this field')
    expect(errorOf(schema, '')).toBe('Fill in this field')
    expect(errorOf(schema, '   ')).toBe('Fill in this field')
  })

  it('accepts a value holding something other than spaces', () => {
    expect(errorOf(schema, ' someone ')).toBeUndefined()
  })
})

describe('chosenPasswordSchema', () => {
  const schema = chosenPasswordSchema([
    { code: 'min_length', value: 15 },
    { code: 'max_length', value: 64 }
  ])

  it('asks for a password when it is empty or blank', () => {
    expect(errorOf(schema, undefined)).toBe('Choose a password')
    expect(errorOf(schema, '')).toBe('Choose a password')
    expect(errorOf(schema, ' '.repeat(15))).toBe('Choose a password')
  })

  it('names the first rule the password breaks', () => {
    expect(errorOf(schema, 'a'.repeat(14))).toBe('Use at least 15 characters')
    expect(errorOf(schema, 'a'.repeat(65))).toBe('Use at most 64 characters')
  })

  it('accepts a password meeting every rule', () => {
    expect(errorOf(schema, 'a'.repeat(15))).toBeUndefined()
  })

  it('checks no length when the step publishes no rule', () => {
    expect(errorOf(chosenPasswordSchema([]), 'a')).toBeUndefined()
  })
})
