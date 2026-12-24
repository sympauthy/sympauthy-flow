import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { consentFlowResourceSchema } from '@/client/model/ConsentFlowResource'

describe('consentFlowResourceSchema', () => {
  const validate = new Ajv().compile(consentFlowResourceSchema)

  it('accepts scopes to consent to', () => {
    expect(
      validate({
        scopes: ['profile', 'invoices:read'],
        cancel_url: 'https://auth.example.com/api/v1/flow/cancel'
      })
    ).toBe(true)
  })

  it('accepts a redirect without scopes', () => {
    expect(validate({ redirect_url: 'https://auth.example.com/flow/claims?state=abc' })).toBe(true)
  })

  it('refuses an answer with neither scopes nor a redirect', () => {
    expect(validate({ cancel_url: 'https://auth.example.com/api/v1/flow/cancel' })).toBe(false)
  })

  it('refuses an empty list of scopes without a redirect', () => {
    expect(validate({ scopes: [] })).toBe(false)
    expect(validate({ scopes: null })).toBe(false)
  })

  it('refuses a scope that is not a code', () => {
    expect(validate({ scopes: [42] })).toBe(false)
  })
})
