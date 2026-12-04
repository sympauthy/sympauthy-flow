import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { resetPasswordValidationFlowResourceSchema } from '@/client/model/ResetPasswordValidationFlowResource'

describe('resetPasswordValidationFlowResourceSchema', () => {
  const validate = new Ajv().compile(resetPasswordValidationFlowResourceSchema)

  it('accepts the length of the code beside the login', () => {
    expect(validate({ login: 'user@example.com', code_length: 8 })).toBe(true)
  })

  it('accepts a login from a server that does not publish the length', () => {
    expect(validate({ login: 'user@example.com' })).toBe(true)
  })

  it('refuses a length no code can have', () => {
    expect(validate({ login: 'user@example.com', code_length: 0 })).toBe(false)
    expect(validate({ login: 'user@example.com', code_length: 6.5 })).toBe(false)
  })
})
