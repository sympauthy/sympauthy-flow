import { describe, expect, it } from 'vitest'
import {
  getPasswordRuleError,
  getPasswordRuleLabel,
  getPasswordRules,
  isPasswordRuleMet
} from '@/utils/PasswordRuleUtils'

describe('getPasswordRules', () => {
  it('keeps the rules it knows, in the order the step publishes them', () => {
    expect(
      getPasswordRules([
        { code: 'max_length', type: 'integer', value: 64 },
        { code: 'min_length', type: 'integer', value: 15 }
      ])
    ).toEqual([
      { code: 'max_length', value: 64 },
      { code: 'min_length', value: 15 }
    ])
  })

  it('leaves out a rule whose code it does not know', () => {
    expect(
      getPasswordRules([
        { code: 'not_common', type: 'boolean', value: true },
        { code: 'min_length', type: 'integer', value: 15 }
      ])
    ).toEqual([{ code: 'min_length', value: 15 }])
  })

  it('leaves out a known rule whose value is not an integer', () => {
    expect(getPasswordRules([{ code: 'min_length', type: 'string', value: '15' }])).toEqual([])
    expect(getPasswordRules([{ code: 'min_length', type: 'integer', value: 1.5 }])).toEqual([])
  })

  it('has no rule when the step publishes none', () => {
    expect(getPasswordRules(undefined)).toEqual([])
  })
})

describe('isPasswordRuleMet', () => {
  const minLength = { code: 'min_length', value: 15 } as const
  const maxLength = { code: 'max_length', value: 64 } as const

  it('meets a minimum length once the password is as long', () => {
    expect(isPasswordRuleMet(minLength, 'a'.repeat(14))).toBe(false)
    expect(isPasswordRuleMet(minLength, 'a'.repeat(15))).toBe(true)
  })

  it('meets a maximum length while the password is no longer', () => {
    expect(isPasswordRuleMet(maxLength, 'a'.repeat(64))).toBe(true)
    expect(isPasswordRuleMet(maxLength, 'a'.repeat(65))).toBe(false)
  })

  it('counts a character outside the Basic Multilingual Plane once', () => {
    expect(isPasswordRuleMet(minLength, '😀'.repeat(14))).toBe(false)
    expect(isPasswordRuleMet(minLength, '😀'.repeat(15))).toBe(true)
    expect(isPasswordRuleMet(maxLength, '😀'.repeat(33))).toBe(true)
  })

  it('counts a letter and its combining accent once, as the server does in NFC', () => {
    expect(isPasswordRuleMet(minLength, 'e\u0301'.repeat(14))).toBe(false)
    expect(isPasswordRuleMet(minLength, 'e\u0301'.repeat(15))).toBe(true)
    expect(isPasswordRuleMet(maxLength, 'e\u0301'.repeat(64))).toBe(true)
  })

  it('meets no rule with a blank password', () => {
    expect(isPasswordRuleMet(maxLength, '')).toBe(false)
    expect(isPasswordRuleMet(maxLength, undefined)).toBe(false)
    expect(isPasswordRuleMet(minLength, ' '.repeat(15))).toBe(false)
  })
})

describe('getPasswordRuleLabel', () => {
  it('words each rule by its value', () => {
    expect(getPasswordRuleLabel({ code: 'min_length', value: 15 })).toBe('At least 15 characters')
    expect(getPasswordRuleLabel({ code: 'max_length', value: 64 })).toBe('At most 64 characters')
    expect(getPasswordRuleLabel({ code: 'min_length', value: 1 })).toBe('At least 1 character')
  })
})

describe('getPasswordRuleError', () => {
  it('says what to do', () => {
    expect(getPasswordRuleError({ code: 'min_length', value: 15 })).toBe(
      'Use at least 15 characters'
    )
    expect(getPasswordRuleError({ code: 'max_length', value: 64 })).toBe(
      'Use at most 64 characters'
    )
  })
})
