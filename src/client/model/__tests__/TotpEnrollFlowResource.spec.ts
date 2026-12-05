import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { totpEnrollFlowResourceSchema } from '@/client/model/TotpEnrollFlowResource'

describe('totpEnrollFlowResourceSchema', () => {
  const validate = new Ajv().compile(totpEnrollFlowResourceSchema)

  it('accepts an enrollment', () => {
    expect(
      validate({
        uri: 'otpauth://totp/SympAuthy:alice?secret=JBSWY3DPEHPK3PXP',
        secret: 'JBSWY3DPEHPK3PXP',
        cancel_url: 'https://auth.example.com/api/v1/flow/cancel'
      })
    ).toBe(true)
  })

  it('accepts a redirect without an enrollment', () => {
    expect(validate({ redirect_url: 'https://auth.example.com/flow/mfa/totp?state=abc' })).toBe(
      true
    )
  })

  it('refuses an answer with neither an enrollment nor a redirect', () => {
    expect(validate({ cancel_url: 'https://auth.example.com/api/v1/flow/cancel' })).toBe(false)
  })

  it('refuses an enrollment missing its secret', () => {
    expect(validate({ uri: 'otpauth://totp/SympAuthy:alice?secret=JBSWY3DPEHPK3PXP' })).toBe(false)
  })
})
