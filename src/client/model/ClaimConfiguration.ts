import type { ClaimType } from '@/client/model/config/ClaimType'
import type { ClaimGroup } from '@/client/model/config/ClaimGroup'

export interface ClaimConfiguration {
  id: string
  required: boolean
  name: string
  type: ClaimType
  group?: ClaimGroup
  /**
   * Whether the invitation the flow was started with locks the claim: it is drawn read-only, filled in
   * with the value the step answers.
   */
  locked?: boolean
}
