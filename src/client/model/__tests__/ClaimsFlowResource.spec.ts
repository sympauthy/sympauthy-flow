import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { claimsFlowResourceSchema } from '@/client/model/ClaimsFlowResource'

describe('claimsFlowResourceSchema', () => {
  const validate = new Ajv().compile(claimsFlowResourceSchema)

  const givenName = {
    id: 'given_name',
    required: false,
    name: 'Given name',
    type: 'string',
    group: 'identity',
    collected: true,
    value: 'Jane'
  }

  it('accepts a claim the invitation locks, and one answered without `locked`', () => {
    expect(validate({ claims: [{ ...givenName, locked: true }, givenName] })).toBe(true)
  })

  it('refuses a `locked` that is not a boolean', () => {
    expect(validate({ claims: [{ ...givenName, locked: 'true' }] })).toBe(false)
  })

  it('accepts any group and type, a hint, a group name, and a value of any JSON type', () => {
    expect(
      validate({
        claims: [
          { ...givenName, hint: 'As on your passport.' },
          { ...givenName, id: 'locale', type: 'locale', group: 'locale' },
          {
            ...givenName,
            id: 'employee_number',
            type: 'number',
            group: 'employment',
            group_name: 'Employment',
            value: 42
          },
          {
            ...givenName,
            id: 'newsletter',
            type: 'boolean',
            group: undefined,
            value: undefined,
            suggested_value: true
          }
        ]
      })
    ).toBe(true)
  })
})
