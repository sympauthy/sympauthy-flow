import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { claimValidationFlowResourceSchema } from '@/client/model/ClaimsValidationFlowResource'

describe('claimValidationFlowResourceSchema', () => {
  const validate = new Ajv().compile(claimValidationFlowResourceSchema)
  const code = { id: 'abc', media: 'email', reasons: ['email_claim'] }

  it('accepts the length of the code beside it', () => {
    expect(validate({ media: 'email', code, code_length: 8 })).toBe(true)
  })

  it('accepts a code from a server that does not publish its length', () => {
    expect(validate({ media: 'email', code })).toBe(true)
  })

  it('refuses a length no code can have', () => {
    expect(validate({ media: 'email', code, code_length: 0 })).toBe(false)
    expect(validate({ media: 'email', code, code_length: 6.5 })).toBe(false)
  })
})
