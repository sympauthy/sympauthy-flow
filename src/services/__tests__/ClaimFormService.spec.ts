import { describe, expect, it } from 'vitest'
import type { Schema } from 'yup'
import { ClaimFormService } from '@/services/ClaimFormService'
import type { ClaimConfiguration } from '@/client/model/ClaimConfiguration'

describe('ClaimFormService.getSignUpSchemaForClaim', () => {
  const service = new ClaimFormService()

  const errorOf = (schema: Schema, value: unknown) => {
    try {
      schema.validateSync(value)
      return undefined
    } catch (e) {
      return (e as Error).message
    }
  }

  const claim = (claim: Partial<ClaimConfiguration>): ClaimConfiguration => ({
    id: 'nickname',
    name: 'Nickname',
    type: 'string',
    required: false,
    ...claim
  })

  const email = service.getSignUpSchemaForClaim(claim({ id: 'email', type: 'email' }))

  it('refuses an empty field, whatever the claim requires, in its own words', () => {
    expect(errorOf(email, '')).toBe('Enter your email address')
    expect(errorOf(email, '   ')).toBe('Enter your email address')
    expect(
      errorOf(service.getSignUpSchemaForClaim(claim({ id: 'preferred_username' })), undefined)
    ).toBe('Enter your username')
    expect(
      errorOf(
        service.getSignUpSchemaForClaim(claim({ id: 'phone_number', type: 'phone_number' })),
        ''
      )
    ).toBe('Enter your phone number')
    expect(errorOf(service.getSignUpSchemaForClaim(claim({})), '')).toBe('Fill in this field')
  })

  it('refuses a value that is not an email address', () => {
    expect(errorOf(email, 'not-an-email')).toBe('Enter an email address like name@example.com')
    expect(errorOf(email, 'someone@example.com')).toBeUndefined()
  })

  it('keeps refusing a phone number that is not in E.164 format', () => {
    const phone = service.getSignUpSchemaForClaim(
      claim({ id: 'phone_number', type: 'phone_number' })
    )
    expect(errorOf(phone, '0612345678')).toBe(
      'Phone number must be in E.164 format (e.g. +15551234567)'
    )
    expect(errorOf(phone, '+33612345678')).toBeUndefined()
  })
})
