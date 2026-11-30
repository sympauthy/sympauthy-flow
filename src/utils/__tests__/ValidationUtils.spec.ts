import { describe, expect, it } from 'vitest'
import { chosenPasswordSchema, isEmailAddress } from '@/utils/ValidationUtils'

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

describe('chosenPasswordSchema', () => {
  const errorOf = (schema: ReturnType<typeof chosenPasswordSchema>, value: unknown) => {
    try {
      schema.validateSync(value)
      return undefined
    } catch (e) {
      return (e as Error).message
    }
  }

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
