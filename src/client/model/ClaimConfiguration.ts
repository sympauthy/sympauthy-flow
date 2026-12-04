import type { ClaimType } from '@/client/model/config/ClaimType'
import type { ClaimGroup } from '@/client/model/config/ClaimGroup'

export interface ClaimConfiguration {
  id: string
  required: boolean
  name: string
  /** What the claim is for, where its name cannot say it, in the language of the request. */
  hint?: string
  type: ClaimType
  group?: ClaimGroup
  /** The name of a group a deployment declares, or its identifier where it names it nowhere. */
  group_name?: string
  /**
   * Whether the invitation the flow was started with locks the claim: it is drawn read-only, filled in
   * with the value the step answers.
   */
  locked?: boolean
}

/**
 * The properties of a claim's schema, spread into the `properties` of the schema of a resource
 * holding one. The type and the group are any text: a step answering one the flow does not know
 * still loads.
 */
export const claimConfigurationProperties = {
  id: {
    type: 'string'
  },
  required: {
    type: 'boolean'
  },
  name: {
    type: 'string'
  },
  hint: {
    type: 'string',
    nullable: true
  },
  type: {
    type: 'string'
  },
  group: {
    type: 'string',
    nullable: true
  },
  group_name: {
    type: 'string',
    nullable: true
  },
  locked: {
    type: 'boolean',
    nullable: true
  }
} as const
