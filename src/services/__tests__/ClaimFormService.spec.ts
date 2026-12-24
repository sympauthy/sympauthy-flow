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
      'Enter your phone number with its country code and no spaces, like +15551234567'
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

describe('ClaimFormService.getClaimSections', () => {
  const service = new ClaimFormService()

  const claim = (
    id: string,
    group?: string,
    values: Partial<ClaimWithValues> = {}
  ): ClaimWithValues => ({
    id,
    name: id,
    type: 'string',
    required: false,
    group,
    ...values
  })

  const layout = (claims: Array<ClaimWithValues>) =>
    service.getClaimSections(claims).map((section) => ({
      group: section.group,
      headed: section.headed,
      rows: section.rows.map((row) => row.map((options) => options.claim.id))
    }))

  // The shipped claims, in the order the server answers them.
  const shipped = [
    claim('preferred_username', 'about'),
    claim('email', 'contact'),
    claim('locale', 'locale'),
    claim('given_name', 'identity'),
    claim('family_name', 'identity'),
    claim('name', 'identity'),
    claim('birthdate', 'about'),
    claim('gender', 'about'),
    claim('phone_number', 'contact'),
    claim('website', 'links'),
    claim('profile', 'links'),
    claim('zoneinfo', 'locale')
  ]

  it('draws the standard groups in their order, each with its own claims in theirs', () => {
    expect(layout(shipped)).toEqual([
      { group: 'identity', headed: true, rows: [['given_name', 'family_name'], ['name']] },
      {
        group: 'about',
        headed: true,
        rows: [['preferred_username'], ['birthdate', 'gender']]
      },
      { group: 'contact', headed: true, rows: [['email'], ['phone_number']] },
      { group: 'links', headed: true, rows: [['website'], ['profile']] },
      { group: 'locale', headed: true, rows: [['zoneinfo', 'locale']] }
    ])
  })

  it('places a standard claim in the group the server answers, after its own claims', () => {
    const claims = shipped.map((it) => (it.id === 'birthdate' ? { ...it, group: 'contact' } : it))
    expect(layout(claims).find((it) => it.group === 'contact')?.rows).toEqual([
      ['email'],
      ['phone_number'],
      ['birthdate']
    ])
    expect(layout(claims).find((it) => it.group === 'about')?.rows).toEqual([
      ['preferred_username'],
      ['gender']
    ])
  })

  it('draws a declared group after the standard ones, and the claims in none last', () => {
    expect(
      layout([
        claim('employee_id', 'employment'),
        claim('badge'),
        claim('email', 'contact'),
        claim('manager_email', 'employment'),
        claim('team', 'team')
      ])
    ).toEqual([
      { group: 'contact', headed: false, rows: [['email']] },
      { group: 'employment', headed: true, rows: [['employee_id'], ['manager_email']] },
      { group: 'team', headed: true, rows: [['team']] },
      { group: undefined, headed: true, rows: [['badge']] }
    ])
  })

  it('names a declared group by the name the server answers for it', () => {
    const sections = service.getClaimSections([
      claim('employee_id', 'employment', { group_name: 'Employment' })
    ])
    expect(sections[0]?.groupName).toBe('Employment')
    const named = service.getClaimSections([
      claim('employee_id', 'employment', { group_name: null as unknown as undefined }),
      claim('manager_email', 'employment', { group_name: 'Employment' })
    ])
    expect(named[0]?.groupName).toBe('Employment')
  })

  it('heads a group of one field unless the field is one of its own standard claims', () => {
    expect(layout([claim('locale', 'locale')])[0]?.headed).toBe(false)
    expect(layout([claim('office_zone', 'locale')])[0]?.headed).toBe(true)
    expect(layout([claim('locale', 'about')])[0]?.headed).toBe(true)
  })

  it('draws every name claim, the display name after the last name part', () => {
    expect(
      layout([
        claim('name', 'identity', { required: true }),
        claim('middle_name', 'identity'),
        claim('given_name', 'identity'),
        claim('family_name', 'identity')
      ])[0]?.rows
    ).toEqual([['given_name', 'middle_name', 'family_name'], ['name']])
    expect(
      layout([claim('name'), claim('given_name'), claim('email'), claim('family_name')])[0]?.rows
    ).toEqual([['given_name'], ['email'], ['family_name'], ['name']])
  })

  it('draws the whole address or its parts, as the sign-up page does', () => {
    expect(
      layout([
        claim('formatted', 'address'),
        claim('country', 'address'),
        claim('postal_code', 'address'),
        claim('door_code', 'address')
      ])[0]?.rows
    ).toEqual([['postal_code', 'country'], ['door_code']])
    expect(
      layout([claim('formatted', 'address', { required: true }), claim('country', 'address')])[0]
        ?.rows
    ).toEqual([['formatted']])
  })

  it('shares a row only between claims of a pattern drawn one after the other', () => {
    expect(
      layout([claim('zoneinfo'), claim('badge'), claim('locale'), claim('locality')])[0]?.rows
    ).toEqual([['zoneinfo'], ['badge'], ['locale'], ['locality']])
    expect(layout([claim('family_name'), claim('given_name')])[0]?.rows).toEqual([
      ['family_name', 'given_name']
    ])
  })

  it('lists the name parts drawn beside the display name', () => {
    const sections = service.getClaimSections([
      claim('family_name', 'identity'),
      claim('name', 'identity'),
      claim('given_name', 'about')
    ])
    expect(service.getDisplayNameParts(sections)).toEqual(['family_name'])
    expect(
      service.getDisplayNameParts(service.getClaimSections([claim('name'), claim('email')]))
    ).toEqual([])
  })
})

describe('ClaimFormService.getSchemaForClaim', () => {
  const service = new ClaimFormService()

  const claim = (claim: Partial<ClaimConfiguration>): ClaimConfiguration => ({
    id: 'nickname',
    name: 'Nickname',
    type: 'string',
    required: true,
    ...claim
  })

  it('refuses a required field left empty in words saying what to enter', () => {
    expect(errorOf(service.getSchemaForClaim(claim({ id: 'family_name' })), '')).toBe(
      'Enter your last name'
    )
    expect(errorOf(service.getSchemaForClaim(claim({ id: 'locale', type: 'locale' })), ' ')).toBe(
      'Choose your language'
    )
    expect(
      errorOf(service.getSchemaForClaim(claim({ id: 'employee_id', name: 'Employee ID' })), '')
    ).toBe('Enter Employee ID')
  })

  it('takes an optional field left empty', () => {
    expect(errorOf(service.getSchemaForClaim(claim({ required: false })), '')).toBeUndefined()
    expect(
      errorOf(service.getSchemaForClaim(claim({ type: 'date', required: false })), '')
    ).toBeUndefined()
  })

  it('says what is wrong with a date', () => {
    const birthdate = service.getSchemaForClaim(claim({ id: 'birthdate', type: 'date' }))
    expect(errorOf(birthdate, '')).toBe('Enter your date of birth')
    expect(errorOf(birthdate, { day: '9', month: '12', year: '' })).toBe('Enter a full date')
    expect(errorOf(birthdate, { day: '9', month: '12', year: '99' })).toBe(
      'Enter the year in four digits'
    )
    expect(errorOf(birthdate, { day: '31', month: '02', year: '2000' })).toBe('Enter a real date')
    expect(errorOf(birthdate, '1815-12-09')).toBeUndefined()
  })

  it('takes whatever a claim the invitation locks holds, which the person cannot change', () => {
    const birthdate = claim({ id: 'birthdate', type: 'date', locked: true })
    expect(errorOf(service.getSchemaForClaim(birthdate), '1990')).toBeUndefined()
    expect(errorOf(service.getSchemaForClaim(birthdate), 'December 9')).toBeUndefined()
  })

  it('keeps refusing a phone number that is not in E.164 format', () => {
    const phone = service.getSchemaForClaim(claim({ id: 'phone_number', type: 'phone_number' }))
    expect(errorOf(phone, '0612345678')).toBe(
      'Enter your phone number with its country code and no spaces, like +15551234567'
    )
    expect(errorOf(phone, '+33 6 12 34 56 78')).toBe(
      'Enter your phone number with its country code and no spaces, like +15551234567'
    )
    expect(errorOf(phone, '+33612345678')).toBeUndefined()
    expect(errorOf(phone, '+33612345678 ')).toBeUndefined()
  })

  it('refuses a value that is not an email address, as the sign-up page does', () => {
    const email = service.getSchemaForClaim(claim({ id: 'email', type: 'email' }))
    expect(errorOf(email, 'not-an-email')).toBe('Enter an email address like name@example.com')
    expect(errorOf(email, 'someone@example.com')).toBeUndefined()
  })
})

describe('ClaimFormService.getInitialValues', () => {
  const service = new ClaimFormService()

  it('starts a field holding a value that is not a text with its JSON text', () => {
    expect(
      service.getInitialValues([
        {
          id: 'employee_number',
          name: 'N',
          type: 'number',
          required: false,
          collected: true,
          value: 42
        },
        { id: 'newsletter', name: 'N', type: 'boolean', required: false, suggested_value: true }
      ])
    ).toEqual({ employee_number: '42', newsletter: 'true' })
  })
})

describe('ClaimFormService.getDrawnClaimIds on the sign-up page', () => {
  const service = new ClaimFormService()

  it('draws a claim of a group but the identity and the address one as a claim in none', () => {
    expect(
      service.getDrawnClaimIds([
        { id: 'email', name: 'Email', type: 'email', required: true, group: 'contact' },
        {
          id: 'preferred_username',
          name: 'Username',
          type: 'string',
          required: true,
          group: 'about'
        }
      ])
    ).toEqual(['email', 'preferred_username'])
  })
})
