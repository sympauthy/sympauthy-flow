import type { JSONSchemaType } from 'ajv'

/**
 * What every step answering a `GET` carries beside its own fields, absent beside a `redirect_url`.
 */
export type FlowStepResource = {
  /** Link leaving the flow; absent where leaving has nowhere to go. */
  cancel_url?: string
}

/** Spread into the `properties` of a step's schema. */
export const flowStepResourceProperties: JSONSchemaType<FlowStepResource>['properties'] = {
  cancel_url: {
    type: 'string',
    nullable: true
  }
}
