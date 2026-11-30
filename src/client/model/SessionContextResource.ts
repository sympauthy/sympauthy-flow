import type { JSONSchemaType } from 'ajv'
import {
  type ClientReferenceResource,
  clientReferenceResourceSchema
} from '@/client/model/ClientReferenceResource'

/**
 * What frames every page of a session, whichever step it shows. A state that resolves to no
 * session is answered with none of its members.
 */
export type SessionContextResource = {
  /** The client the session was started for; absent on a session no client started. */
  client?: ClientReferenceResource
  /** The languages the client asked the pages to be shown in, most preferred first, as it wrote them. */
  ui_locales?: Array<string>
}

export const sessionContextResourceSchema: JSONSchemaType<SessionContextResource> = {
  type: 'object',
  properties: {
    client: {
      ...clientReferenceResourceSchema,
      nullable: true
    },
    ui_locales: {
      type: 'array',
      items: { type: 'string' },
      nullable: true
    }
  },
  additionalProperties: true
}
