import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { passkeyChallengeFlowResourceSchema } from '@/client/model/PasskeyChallengeFlowResource'

describe('passkeyChallengeFlowResourceSchema', () => {
  const validate = new Ajv().compile(passkeyChallengeFlowResourceSchema)

  it('accepts the options the server answers', () => {
    expect(
      validate({
        passkey: {
          challenge: 'Y2hhbGxlbmdl',
          rpId: 'example.com',
          allowCredentials: [{ type: 'public-key', id: 'Y3JlZA' }],
          userVerification: 'required'
        },
        back_url: 'https://auth.example.com/api/v1/flow/back?state=abc'
      })
    ).toBe(true)
  })

  it('accepts a redirect without options', () => {
    expect(validate({ redirect_url: 'https://auth.example.com/flow/mfa/totp?state=abc' })).toBe(
      true
    )
  })

  it('refuses an answer with neither options nor a redirect', () => {
    expect(validate({ cancel_url: 'https://auth.example.com/api/v1/flow/cancel' })).toBe(false)
  })

  it('refuses options without a challenge', () => {
    expect(validate({ passkey: { rpId: 'example.com' } })).toBe(false)
  })
})
