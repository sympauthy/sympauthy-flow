import { describe, expect, it } from 'vitest'
import Ajv from 'ajv'
import { sessionContextResourceSchema } from '@/client/model/SessionContextResource'
import { getClientName } from '@/client/model/ClientReferenceResource'

describe('sessionContextResourceSchema', () => {
  const validate = new Ajv().compile(sessionContextResourceSchema)

  it('accepts the client and the languages it asked for', () => {
    expect(
      validate({
        client: { id: 'acme', display_name: 'Acme Notes' },
        ui_locales: ['fr-CA', 'fr', 'en']
      })
    ).toBe(true)
  })

  it('accepts a client without a display name', () => {
    expect(validate({ client: { id: 'acme' } })).toBe(true)
  })

  it('accepts the context of a state that resolves to no session', () => {
    expect(validate({})).toBe(true)
  })

  it('refuses a client without an identifier', () => {
    expect(validate({ client: { display_name: 'Acme Notes' } })).toBe(false)
  })

  it('refuses languages that are not tags', () => {
    expect(validate({ ui_locales: 'fr en' })).toBe(false)
    expect(validate({ ui_locales: [1] })).toBe(false)
  })
})

describe('getClientName', () => {
  it('returns the display name the deployment gives the client', () => {
    expect(getClientName({ id: 'example', display_name: 'Example' })).toBe('Example')
  })

  it('returns nothing when the client has no display name', () => {
    expect(getClientName({ id: 'example' })).toBeUndefined()
  })

  it('returns nothing without a client', () => {
    expect(getClientName(undefined)).toBeUndefined()
  })
})
