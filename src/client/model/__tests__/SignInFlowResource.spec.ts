import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { signInFlowResourceSchema } from '@/client/model/SignInFlowResource'

describe('signInFlowResourceSchema', () => {
  const validate = new Ajv().compile(signInFlowResourceSchema)

  it('accepts the link leaving the flow', () => {
    expect(
      validate({
        providers: [],
        cancel_url: 'https://auth.example.com/api/v1/flow/cancel?state=abc'
      })
    ).toBe(true)
  })

  it('accepts a step without a link leaving the flow', () => {
    expect(validate({ providers: [] })).toBe(true)
  })
})
