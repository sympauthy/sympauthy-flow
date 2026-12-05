import type { JSONSchemaType } from 'ajv'

/**
 * What every step answering a `GET` carries beside its own fields, which are absent beside a
 * `redirect_url`.
 */
export type FlowStepResource = {
  /** Link leaving the flow; absent where leaving has nowhere to go. */
  cancel_url?: string
  /**
   * Where the page posts to go back to the step before, undoing what the person did there; absent
   * where there is no step to go back to.
   */
  back_url?: string
  /**
   * The step the session stands on, where the person is sent instead when it is not this one.
   * Consumers check it first.
   */
  redirect_url?: string
}

/** Spread into the `properties` of a step's schema. */
export const flowStepResourceProperties: JSONSchemaType<FlowStepResource>['properties'] = {
  cancel_url: {
    type: 'string',
    nullable: true
  },
  back_url: {
    type: 'string',
    nullable: true
  },
  redirect_url: {
    type: 'string',
    nullable: true
  }
}
