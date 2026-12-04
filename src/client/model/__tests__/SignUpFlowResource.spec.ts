import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { signUpFlowResourceSchema } from '@/client/model/SignUpFlowResource'

describe('signUpFlowResourceSchema', () => {
  const validate = new Ajv().compile(signUpFlowResourceSchema)

  it('accepts the rules a password is held to, whatever their type', () => {
    expect(
      validate({
        password: {
          identifier_claims: [],
          password_rules: [
            { code: 'min_length', type: 'integer', value: 15 },
            { code: 'not_common', type: 'boolean', value: true }
          ]
        }
      })
    ).toBe(true)
  })

  it('accepts a password configuration without rules', () => {
    expect(validate({ password: { identifier_claims: [] } })).toBe(true)
  })

  it('refuses a rule without a value', () => {
    expect(
      validate({
        password: {
          identifier_claims: [],
          password_rules: [{ code: 'min_length', type: 'integer' }]
        }
      })
    ).toBe(false)
  })

  it('accepts an identifier claim locked to the value the invitation pre-assigns', () => {
    expect(
      validate({
        password: {
          identifier_claims: [
            {
              id: 'email',
              required: true,
              name: 'Email',
              type: 'email',
              locked: true,
              value: 'jane@enterprise.com'
            },
            { id: 'preferred_username', required: true, name: 'Username', type: 'string' }
          ]
        }
      })
    ).toBe(true)
  })

  it('accepts an identifier claim in any group, of any type', () => {
    expect(
      validate({
        password: {
          identifier_claims: [
            { id: 'email', required: true, name: 'Email', type: 'email', group: 'contact' },
            { id: 'badge', required: true, name: 'Badge', type: 'number', group: 'employment' }
          ]
        }
      })
    ).toBe(true)
  })
})
