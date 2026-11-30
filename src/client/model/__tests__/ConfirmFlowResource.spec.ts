import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { confirmFlowResourceSchema } from '@/client/model/ConfirmFlowResource'

describe('confirmFlowResourceSchema', () => {
  const validate = new Ajv().compile(confirmFlowResourceSchema)

  it('accepts an action to confirm', () => {
    expect(validate({ action: 'enroll_mfa', requires_reauthentication: false })).toBe(true)
  })

  it('accepts a redirect without an action', () => {
    expect(validate({ redirect_url: 'https://auth.example.com/flow/sign-in?state=abc' })).toBe(true)
  })

  it('refuses an answer with neither an action nor a redirect', () => {
    expect(validate({ requires_reauthentication: false })).toBe(false)
  })
})
