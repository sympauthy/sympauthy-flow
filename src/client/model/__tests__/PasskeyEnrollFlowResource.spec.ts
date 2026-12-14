import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { passkeyEnrollFlowResourceSchema } from '@/client/model/PasskeyEnrollFlowResource'

describe('passkeyEnrollFlowResourceSchema', () => {
  const validate = new Ajv().compile(passkeyEnrollFlowResourceSchema)

  const passkey = {
    rp: { id: 'example.com', name: 'auth.example.com' },
    user: { id: 'dXNlcg', name: 'alice@example.com', displayName: 'alice@example.com' },
    challenge: 'Y2hhbGxlbmdl',
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
    excludeCredentials: [],
    authenticatorSelection: {
      residentKey: 'required',
      requireResidentKey: true,
      userVerification: 'required'
    },
    attestation: 'none'
  }

  it('accepts the options the server answers', () => {
    expect(
      validate({
        passkey,
        cancel_url: 'https://auth.example.com/api/v1/flow/cancel',
        back_url: 'https://auth.example.com/api/v1/flow/back?state=abc'
      })
    ).toBe(true)
  })

  it('accepts a redirect without options', () => {
    expect(validate({ redirect_url: 'https://auth.example.com/flow/mfa?state=abc' })).toBe(true)
  })

  it('refuses an answer with neither options nor a redirect', () => {
    expect(validate({ cancel_url: 'https://auth.example.com/api/v1/flow/cancel' })).toBe(false)
  })

  it('refuses options naming no account', () => {
    expect(validate({ passkey: { ...passkey, user: { id: 'dXNlcg' } } })).toBe(false)
  })
})
