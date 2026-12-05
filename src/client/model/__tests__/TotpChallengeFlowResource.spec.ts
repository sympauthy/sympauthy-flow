import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { totpChallengeFlowResourceSchema } from '@/client/model/TotpChallengeFlowResource'

describe('totpChallengeFlowResourceSchema', () => {
  const validate = new Ajv().compile(totpChallengeFlowResourceSchema)

  it('accepts a challenge waiting for a code', () => {
    expect(validate({ cancel_url: 'https://auth.example.com/api/v1/flow/cancel' })).toBe(true)
    expect(validate({})).toBe(true)
  })

  it('accepts a redirect', () => {
    expect(validate({ redirect_url: 'https://auth.example.com/flow/claims?state=abc' })).toBe(true)
  })
})
