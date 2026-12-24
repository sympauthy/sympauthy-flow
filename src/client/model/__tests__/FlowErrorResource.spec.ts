import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { flowErrorResourceSchema } from '@/client/model/FlowErrorResource'

describe('flowErrorResourceSchema', () => {
  const validate = new Ajv().compile(flowErrorResourceSchema)

  it('accepts the link leaving the flow', () => {
    expect(
      validate({
        error_code: 'auth.interactive_flow_session.validate.expired',
        description: 'Your sign-in has expired.',
        cancel_url: 'https://auth.example.com/api/v1/flow/cancel?state=abc'
      })
    ).toBe(true)
  })

  it('accepts a failure without a link leaving the flow', () => {
    expect(validate({ error_code: 'auth.interactive_flow_session.validate.expired' })).toBe(true)
  })

  it('accepts a redirect without an error code', () => {
    expect(validate({ redirect_url: 'https://auth.example.com/flow/sign-in?state=abc' })).toBe(true)
  })

  it('refuses an answer with neither an error code nor a redirect', () => {
    expect(validate({ cancel_url: 'https://auth.example.com/api/v1/flow/cancel?state=abc' })).toBe(
      false
    )
  })
})
