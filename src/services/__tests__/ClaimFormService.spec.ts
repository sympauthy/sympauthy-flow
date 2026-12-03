import { describe, expect, it } from 'vitest'
import { ClaimFormService, type ClaimWithValues } from '@/services/ClaimFormService'
import type { ClaimConfiguration } from '@/client/model/ClaimConfiguration'
import { errorOf } from '@/__tests__/ValidationHelpers'

describe('ClaimFormService.getSignUpSchemaForClaim', () => {
  const service = new ClaimFormService()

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

describe('ClaimFormService.getDrawnClaimIds', () => {
  const service = new ClaimFormService()

  const claim = (id: string, group: ClaimConfiguration['group'], required = false) => ({
    id,
    name: id,
    type: 'string' as const,
    required,
    group
  })

  it('draws the claims split from the name rather than the name, unless it is required', () => {
    const claims = [
      claim('email', undefined),
      claim('name', 'identity'),
      claim('family_name', 'identity'),
      claim('given_name', 'identity')
    ]
    expect(service.getDrawnClaimIds(claims)).toEqual(['email', 'given_name', 'family_name'])

    claims[1] = claim('name', 'identity', true)
    expect(service.getDrawnClaimIds(claims)).toEqual(['email', 'name'])
  })

  it('draws both the whole and its parts when both are required', () => {
    expect(
      service.getDrawnClaimIds([
        claim('formatted', 'address', true),
        claim('country', 'address', true)
      ])
    ).toEqual(['formatted', 'country'])
  })

  it('draws the name alone when nothing splits it', () => {
    expect(service.getDrawnClaimIds([claim('name', 'identity')])).toEqual(['name'])
  })

  it('draws the claims split from the name when one is locked, though the name is required', () => {
    const givenName = { ...claim('given_name', 'identity'), locked: true }
    expect(
      service.getDrawnClaimIds([
        claim('name', 'identity', true),
        givenName,
        claim('family_name', 'identity')
      ])
    ).toEqual(['name', 'given_name', 'family_name'])
  })

  it('draws the name when it is locked, though a claim split from it is required', () => {
    const name = { ...claim('name', 'identity'), locked: true }
    expect(service.getDrawnClaimIds([name, claim('given_name', 'identity', true)])).toEqual([
      'name',
      'given_name'
    ])
  })

  it('asks for no claim it draws no field for at sign-up', () => {
    const schemas = service.getSignUpSchemasForClaimConfigs([
      claim('name', 'identity'),
      claim('given_name', 'identity')
    ])
    expect(Object.keys(schemas)).toEqual(['given_name'])
  })
})

describe('ClaimFormService locked claims', () => {
  const service = new ClaimFormService()

  const claim = (id: string, values: Partial<ClaimWithValues> = {}): ClaimWithValues => ({
    id,
    name: id,
    type: 'string' as const,
    required: false,
    ...values
  })

  it('starts a locked claim with its value, and offers it no suggestion', () => {
    expect(
      service.getInitialValues([
        claim('email', { locked: true, value: 'jane@enterprise.com' }),
        claim('given_name', {
          locked: true,
          collected: true,
          value: 'Jane',
          suggested_value: 'Janet'
        })
      ])
    ).toEqual({ email: 'jane@enterprise.com', given_name: 'Jane' })
  })

  it('starts a collected claim with its value, and any other with its suggestion', () => {
    expect(
      service.getInitialValues([
        claim('given_name', { collected: true, value: 'Jane', suggested_value: 'Janet' }),
        claim('family_name', { collected: false, suggested_value: 'Doe' }),
        claim('nickname', { collected: false, value: null, suggested_value: null })
      ])
    ).toEqual({ given_name: 'Jane', family_name: 'Doe' })
  })

  it('draws a claim locked without a value editable', () => {
    const claims = service.dropLocksWithoutValue([
      claim('email', { locked: true }),
      claim('phone_number', { locked: true, value: null }),
      claim('preferred_username', { locked: true, value: 'jane' })
    ])
    expect(claims.map((it) => it.locked)).toEqual([false, false, true])
  })
})
