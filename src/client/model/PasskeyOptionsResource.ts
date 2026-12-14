import type { JSONSchemaType } from 'ajv'

/*
 * The options of a passkey ceremony are WebAuthn's JSON, spelled as WebAuthn spells it, and handed
 * to the browser untouched. Only the members the flow reads or cannot do without are checked here:
 * every other one passes through as the server answers it.
 */

/**
 * Options asking the browser for a passkey, for `PublicKeyCredential.parseRequestOptionsFromJSON`.
 */
export type PasskeyRequestOptionsResource = {
  challenge: string
}

export const passkeyRequestOptionsResourceSchema: JSONSchemaType<PasskeyRequestOptionsResource> = {
  type: 'object',
  properties: {
    challenge: { type: 'string' }
  },
  required: ['challenge'],
  additionalProperties: true
}

/**
 * Options asking the browser to create a passkey, for
 * `PublicKeyCredential.parseCreationOptionsFromJSON`.
 */
export type PasskeyCreationOptionsResource = {
  challenge: string
  /** The account the passkey is created for, whose `name` the page says it is saved for. */
  user: {
    id: string
    name: string
  }
}

export const passkeyCreationOptionsResourceSchema: JSONSchemaType<PasskeyCreationOptionsResource> =
  {
    type: 'object',
    properties: {
      challenge: { type: 'string' },
      user: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' }
        },
        required: ['id', 'name'],
        additionalProperties: true
      }
    },
    required: ['challenge', 'user'],
    additionalProperties: true
  }
