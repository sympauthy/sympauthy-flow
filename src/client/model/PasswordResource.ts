import type { JSONSchemaType } from 'ajv'
import type { CollectableClaimResource } from '@/client/model/CollectableClaimResource'
import { collectableClaimResourceSchema } from '@/client/model/CollectableClaimResource'
import type { PasswordRuleResource } from '@/client/model/PasswordRuleResource'
import { passwordRuleResourceSchema } from '@/client/model/PasswordRuleResource'

/**
 * Password authentication configuration for a flow step.
 *
 * When present on a step resource, that step allows password authentication.
 * A `null` value means the password method is disabled for that step.
 */
export interface PasswordResource {
  /**
   * Claims that uniquely identify a user. Used as the login during sign-in and
   * as the required claims collected during sign-up.
   */
  identifier_claims: Array<CollectableClaimResource>
  /**
   * Rules the password the end-user chooses is held to, `min_length` always among them.
   * Absent on the sign-in step, where no password is chosen.
   */
  password_rules?: Array<PasswordRuleResource>
}

export const passwordResourceSchema: JSONSchemaType<PasswordResource> = {
  type: 'object',
  properties: {
    identifier_claims: {
      type: 'array',
      items: {
        ...collectableClaimResourceSchema
      }
    },
    password_rules: {
      type: 'array',
      items: {
        ...passwordRuleResourceSchema
      },
      nullable: true
    }
  },
  required: ['identifier_claims'],
  additionalProperties: true
}
