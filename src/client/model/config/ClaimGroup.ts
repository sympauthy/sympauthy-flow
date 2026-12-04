/** The groups the flow names and orders itself, in the order the claims page draws them. */
export const STANDARD_CLAIM_GROUPS = [
  'identity',
  'about',
  'contact',
  'links',
  'address',
  'locale'
] as const

export type StandardClaimGroup = (typeof STANDARD_CLAIM_GROUPS)[number]

/**
 * The group of a claim, as the server answers it: one of the standard groups, or any other a
 * deployment declares, which the claim names in its `group_name`.
 */
export type ClaimGroup = string

export function isStandardClaimGroup(group: ClaimGroup | undefined): group is StandardClaimGroup {
  return STANDARD_CLAIM_GROUPS.some((it) => it === group)
}
