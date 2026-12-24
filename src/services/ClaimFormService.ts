import type { Schema } from 'yup'
import type { ClaimConfiguration } from '@/client/model/ClaimConfiguration'
import { OpenIdClaim } from '@/utils/OpenIdClaim'
import { isStringNotBlankNorEmpty } from '@/utils/StringUtils'
import { checkedString, checkedValue, isEmailAddress, isPhoneNumber } from '@/utils/ValidationUtils'
import { getDateError } from '@/utils/DateUtils'
import { translateMessage } from '@/i18n'
import {
  type ClaimGroup,
  isStandardClaimGroup,
  STANDARD_CLAIM_GROUPS,
  type StandardClaimGroup
} from '@/client/model/config/ClaimGroup'
import type { InjectionKey } from 'vue'

/** A claim as a step answers it: the value it holds or is locked to, and the one suggested. */
export type ClaimWithValues = ClaimConfiguration & {
  collected?: boolean
  value?: unknown
  suggested_value?: unknown
}

export interface ClaimInputOptions {
  getId(): string
}

export class ClaimInputFieldOptions implements ClaimInputOptions {
  constructor(readonly claim: ClaimWithValues) {}

  getId(): string {
    return this.claim.id
  }
}

/** The groups the sign-up page draws as a group, choosing between the whole and its parts. */
type SplitClaimGroup = 'identity' | 'address'

/**
 * The claims of each group: one claim standing for the whole, such as `name`, and the claims it is
 * split into, such as `given_name` and `family_name`, in the order they are drawn.
 */
const GROUP_CLAIMS: Record<SplitClaimGroup, { whole: string; parts: Array<string> }> = {
  identity: {
    whole: OpenIdClaim.NAME,
    parts: [OpenIdClaim.GIVEN_NAME, OpenIdClaim.MIDDLE_NAME, OpenIdClaim.FAMILY_NAME]
  },
  address: {
    whole: OpenIdClaim.FORMATTED,
    parts: [
      OpenIdClaim.STREET_ADDRESS,
      OpenIdClaim.LOCALITY,
      OpenIdClaim.REGION,
      OpenIdClaim.POSTAL_CODE,
      OpenIdClaim.COUNTRY
    ]
  }
}

function isSplitClaimGroup(group: ClaimGroup | undefined): group is SplitClaimGroup {
  return group === 'identity' || group === 'address'
}

/**
 * Whether a claim of a group is drawn whatever the rest of the group: a required one must be filled
 * in, and a locked one shows the person the value the invitation sets.
 */
function isAlwaysDrawn(claim: ClaimConfiguration): boolean {
  return claim.required || claim.locked === true
}

export class ClaimInputGroupOptions implements ClaimInputOptions {
  constructor(
    readonly group: SplitClaimGroup,
    readonly options: Array<ClaimInputFieldOptions>
  ) {}

  getId(): string {
    return this.group
  }

  getClaimOptions(claim: string): ClaimInputFieldOptions | undefined {
    return this.options.find((it) => it.claim.id === claim)
  }

  /**
   * Whether the claim standing for the whole group is drawn: when it is collectable, and either
   * required, locked, or none of the claims it is split into is collectable.
   */
  isWholeDrawn(): boolean {
    const whole = this.getClaimOptions(GROUP_CLAIMS[this.group].whole)
    if (whole === undefined) {
      return false
    }
    return isAlwaysDrawn(whole.claim) || this.getPartOptions().length === 0
  }

  /**
   * Whether the claims the group is split into are drawn: when one of them is collectable, and either
   * one of them is required or locked, or the whole is not drawn.
   */
  arePartsDrawn(): boolean {
    const parts = this.getPartOptions()
    if (parts.length === 0) {
      return false
    }
    return parts.some((it) => isAlwaysDrawn(it.claim)) || !this.isWholeDrawn()
  }

  /** Return the claims the group draws a field for, in the order they are drawn. */
  getDrawnClaimIds(): Array<string> {
    return [
      ...(this.isWholeDrawn() ? [GROUP_CLAIMS[this.group].whole] : []),
      ...(this.arePartsDrawn() ? this.getPartOptions().map((it) => it.claim.id) : [])
    ]
  }

  private getPartOptions(): Array<ClaimInputFieldOptions> {
    return GROUP_CLAIMS[this.group].parts.flatMap((part) => this.getClaimOptions(part) ?? [])
  }
}

/** The name parts, in the order the display name is filled in from them. */
export const NAME_PARTS: ReadonlyArray<string> = [
  OpenIdClaim.GIVEN_NAME,
  OpenIdClaim.MIDDLE_NAME,
  OpenIdClaim.FAMILY_NAME
]

/** The standard claims of each standard group, in the order the claims page draws them. */
const STANDARD_GROUP_CLAIMS: Record<StandardClaimGroup, ReadonlyArray<string>> = {
  identity: [...NAME_PARTS, OpenIdClaim.NAME],
  about: [
    OpenIdClaim.PREFERRED_USERNAME,
    OpenIdClaim.NICKNAME,
    OpenIdClaim.BIRTHDATE,
    OpenIdClaim.GENDER
  ],
  contact: [OpenIdClaim.EMAIL, OpenIdClaim.PHONE_NUMBER],
  links: [OpenIdClaim.WEBSITE, OpenIdClaim.PROFILE, OpenIdClaim.PICTURE],
  address: [OpenIdClaim.FORMATTED, ...GROUP_CLAIMS.address.parts],
  locale: [OpenIdClaim.ZONEINFO, OpenIdClaim.LOCALE]
}

/**
 * The claims that share a row on the claims page, from the `sm` breakpoint, where at least two of
 * one pattern are drawn one after the other in a group.
 */
const ROW_PATTERNS: ReadonlyArray<ReadonlyArray<string>> = [
  NAME_PARTS,
  [OpenIdClaim.BIRTHDATE, OpenIdClaim.GENDER],
  [OpenIdClaim.LOCALITY, OpenIdClaim.REGION],
  [OpenIdClaim.POSTAL_CODE, OpenIdClaim.COUNTRY],
  [OpenIdClaim.ZONEINFO, OpenIdClaim.LOCALE]
]

/** The claims whose error says what to enter in words of its own, rather than with the label. */
const WORDED_REQUIRED_ERRORS: ReadonlyArray<string> = Object.values(STANDARD_GROUP_CLAIMS).flat()

/** A group of the claims page, as it is drawn. */
export interface ClaimSection {
  /** The group the server answers its claims in, or undefined for the claims in none. */
  group?: ClaimGroup
  /** The name the server answers for a group a deployment declares. */
  groupName?: string
  /**
   * Whether it is drawn as a fieldset headed by its name: every group is, but a standard group
   * whose single field is one of its own standard claims, which the field's label already names.
   */
  headed: boolean
  /** Its fields, a row at a time: the fields of a row share it from the `sm` breakpoint. */
  rows: Array<Array<ClaimInputFieldOptions>>
}

/** Return the text a field shows for a value of any JSON type: a text as it is, any other as JSON. */
function toFieldText(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value)
}

export class ClaimFormService {
  /**
   * Return the claims as they are drawn: a claim answered locked without a value is drawn editable,
   * since an empty field the person cannot change could never be filled in.
   */
  dropLocksWithoutValue<T extends ClaimWithValues>(claims: Array<T>): Array<T> {
    return claims.map((claim) =>
      claim.locked && claim.value == null ? { ...claim, locked: false } : claim
    )
  }

  /**
   * Return the value each claim's field starts with: the value a locked claim is locked to, which it
   * is offered no other to replace, then the value a collected claim holds, then the suggested one.
   * A value that is not a text, as a number, starts the field as its JSON text.
   */
  getInitialValues(claims: Array<ClaimWithValues>): Record<string, string> {
    const initialValues: Record<string, string> = {}
    for (const claim of claims) {
      if ((claim.locked || claim.collected) && claim.value != null) {
        initialValues[claim.id] = toFieldText(claim.value)
      } else if (!claim.locked && claim.suggested_value != null) {
        initialValues[claim.id] = toFieldText(claim.suggested_value)
      }
    }
    return initialValues
  }

  /**
   * Return the groups of the claims page, in the order they are drawn: the standard groups in their
   * order, then each group a deployment declares in the order of its first claim, then the claims
   * in no group.
   *
   * A standard group draws its own standard claims first, in their order, then every other claim
   * the server answers in it; any other group draws its claims in the order they are answered. The
   * address group draws its whole or its parts, as the sign-up page does, and the display name
   * follows the last name part drawn in its group.
   */
  getClaimSections(claims: Array<ClaimWithValues>): Array<ClaimSection> {
    const claimsByGroup = new Map<ClaimGroup | undefined, Array<ClaimWithValues>>()
    for (const claim of claims) {
      const group = claim.group || undefined
      const groupClaims = claimsByGroup.get(group)
      if (groupClaims) {
        groupClaims.push(claim)
      } else {
        claimsByGroup.set(group, [claim])
      }
    }
    const declaredGroups = [...claimsByGroup.keys()].filter(
      (group): group is ClaimGroup => group !== undefined && !isStandardClaimGroup(group)
    )
    const groups = [...STANDARD_CLAIM_GROUPS, ...declaredGroups, undefined]
    return groups.flatMap((group) => {
      const groupClaims = claimsByGroup.get(group)
      if (groupClaims === undefined) {
        return []
      }
      const drawnClaims = this.orderSectionClaims(group, groupClaims)
      return [
        {
          group,
          groupName: groupClaims.find((it) => it.group_name != null)?.group_name ?? undefined,
          headed: !(
            isStandardClaimGroup(group) &&
            drawnClaims.length === 1 &&
            STANDARD_GROUP_CLAIMS[group].includes(drawnClaims[0]?.id ?? '')
          ),
          rows: this.toRows(drawnClaims).map((row) =>
            row.map((claim) => new ClaimInputFieldOptions(claim))
          )
        }
      ]
    })
  }

  /**
   * Return the claims the claims page draws a field for, in the order they are drawn: each is also
   * the `id` of its control.
   */
  getSectionsClaims(sections: Array<ClaimSection>): Array<ClaimWithValues> {
    return sections.flatMap((section) => section.rows.flat().map((options) => options.claim))
  }

  /**
   * Return the name parts drawn in the same group as the display name, in the order it is filled in
   * from them, or none where the display name is not drawn beside any.
   */
  getDisplayNameParts(sections: Array<ClaimSection>): Array<string> {
    const section = sections.find((it) =>
      it.rows.some((row) => row.some((options) => options.claim.id === OpenIdClaim.NAME))
    )
    const drawn = section?.rows.flat().map((options) => options.claim.id) ?? []
    return NAME_PARTS.filter((part) => drawn.includes(part))
  }

  private orderSectionClaims(
    group: ClaimGroup | undefined,
    claims: Array<ClaimWithValues>
  ): Array<ClaimWithValues> {
    let ordered = claims
    if (isStandardClaimGroup(group)) {
      const own = STANDARD_GROUP_CLAIMS[group]
      ordered = [
        ...own.flatMap((id) => claims.filter((claim) => claim.id === id)),
        ...claims.filter((claim) => !own.includes(claim.id))
      ]
    }
    if (group === 'address') {
      const split = GROUP_CLAIMS.address
      const drawn = new ClaimInputGroupOptions(
        'address',
        ordered.map((claim) => new ClaimInputFieldOptions(claim))
      ).getDrawnClaimIds()
      ordered = ordered.filter(
        (claim) =>
          drawn.includes(claim.id) || (claim.id !== split.whole && !split.parts.includes(claim.id))
      )
    }
    return this.placeDisplayName(ordered)
  }

  /** Move the display name right after the last name part drawn before or after it. */
  private placeDisplayName(claims: Array<ClaimWithValues>): Array<ClaimWithValues> {
    const name = claims.find((claim) => claim.id === OpenIdClaim.NAME)
    if (name === undefined || !claims.some((claim) => NAME_PARTS.includes(claim.id))) {
      return claims
    }
    const others = claims.filter((claim) => claim !== name)
    const afterLastPart =
      others.length - [...others].reverse().findIndex((claim) => NAME_PARTS.includes(claim.id))
    return [...others.slice(0, afterLastPart), name, ...others.slice(afterLastPart)]
  }

  /**
   * Return [claims] a row at a time: the claims of a pattern drawn one after the other share a row,
   * and every other claim has one of its own.
   */
  private toRows(claims: Array<ClaimWithValues>): Array<Array<ClaimWithValues>> {
    const rows: Array<Array<ClaimWithValues>> = []
    let start = 0
    while (start < claims.length) {
      const pattern = ROW_PATTERNS.find((it) => it.includes(claims[start]?.id ?? ''))
      let end = start + 1
      while (pattern !== undefined && end < claims.length && pattern.includes(claims[end]!.id)) {
        end++
      }
      rows.push(claims.slice(start, end))
      start = end
    }
    return rows
  }

  /** Return the Yup schemas checking the fields the claims page draws for [claims]. */
  getSchemasForClaims(claims: Array<ClaimConfiguration>): Record<string, Schema> {
    return this.getSchemas(claims, (claim) => this.getSchemaForClaim(claim))
  }

  /**
   * Return a Yup schema checking the field the claims page draws for a claim. A field left empty, or
   * holding only spaces, is refused when the claim is required, in words saying what to enter. A
   * date is checked whole, and an email address and a phone number as the sign-up page checks them.
   * A claim the invitation locks is not checked:
   * the person could not change what it holds.
   */
  getSchemaForClaim(claim: ClaimConfiguration): Schema {
    if (claim.locked) {
      return checkedValue(() => undefined)
    }
    if (claim.type === 'date') {
      return checkedValue((value) => {
        const error = getDateError(value)
        if (error === 'empty') {
          return claim.required ? this.getRequiredError(claim) : undefined
        }
        return error && translateMessage(`form_errors.date.${error}`)
      })
    }
    return checkedString((value) => {
      if (!isStringNotBlankNorEmpty(value)) {
        return claim.required ? this.getRequiredError(claim) : undefined
      }
      if (claim.type === 'email' && !isEmailAddress(value)) {
        return translateMessage('form_errors.email_invalid')
      }
      if (claim.type === 'phone_number' && !isPhoneNumber(value)) {
        return translateMessage('form_errors.phone_number_invalid')
      }
      return undefined
    })
  }

  private getRequiredError(claim: ClaimConfiguration): string {
    if (WORDED_REQUIRED_ERRORS.includes(claim.id)) {
      return translateMessage(`form_errors.claim_required.${claim.id}`)
    }
    return translateMessage('form_errors.claim_required.other', { label: claim.name })
  }

  /**
   * Return a list of Yup schema validating the identifier claims a person signs up with.
   *
   * A claim a group draws no field for is left out: nobody could fill it in.
   */
  getSignUpSchemasForClaimConfigs(claims: Array<ClaimConfiguration>): Record<string, Schema> {
    const drawnClaimIds = this.getDrawnClaimIds(claims)
    return this.getSchemas(
      claims.filter((claim) => drawnClaimIds.includes(claim.id)),
      (claim) => this.getSignUpSchemaForClaim(claim)
    )
  }

  private getSchemas(
    claims: Array<ClaimConfiguration>,
    getSchema: (claim: ClaimConfiguration) => Schema
  ): Record<string, Schema> {
    return Object.fromEntries(claims.map((claim) => [claim.id, getSchema(claim)]))
  }

  /**
   * Return a Yup schema validating an identifier claim a person signs up with.
   *
   * Each is refused empty, whatever its `required` says, as the server refuses a sign-up missing any
   * identifier claim. The errors are worded here rather than built from the claim's name, which the
   * server writes with a capital and a deployment may replace with any text.
   */
  getSignUpSchemaForClaim(claim: ClaimConfiguration): Schema {
    return checkedString((value) => {
      if (!isStringNotBlankNorEmpty(value)) {
        return this.getSignUpRequiredError(claim)
      }
      if (claim.type === 'email' && !isEmailAddress(value)) {
        return translateMessage('form_errors.email_invalid')
      }
      if (claim.type === 'phone_number' && !isPhoneNumber(value)) {
        return translateMessage('form_errors.phone_number_invalid')
      }
      return undefined
    })
  }

  private getSignUpRequiredError(claim: ClaimConfiguration): string {
    if (claim.type === 'email') {
      return translateMessage('form_errors.email_required')
    }
    if (claim.id === OpenIdClaim.PREFERRED_USERNAME) {
      return translateMessage('form_errors.username_required')
    }
    if (claim.type === 'phone_number') {
      return translateMessage('form_errors.phone_number_required')
    }
    return translateMessage('form_errors.required')
  }

  /**
   * Return the list of input field and input group the sign-up page displays.
   *
   * The list is sorted in the order they must be presented to the end-user. A claim of the identity
   * or the address group is drawn in its group; a claim of any other is drawn as one in no group.
   */
  getOptionsForClaimConfigs(
    claimConfigs: Array<ClaimConfiguration>
  ): Array<ClaimInputFieldOptions | ClaimInputGroupOptions> {
    const optionsArray: Array<ClaimInputFieldOptions | ClaimInputGroupOptions> = []

    const sortedClaims: Array<string> = []
    for (const claim of claimConfigs) {
      if (!sortedClaims.includes(claim.id)) {
        if (isSplitClaimGroup(claim.group)) {
          const options = this.createInputOptionsForGroup(claim.group, claimConfigs)
          optionsArray.push(options)
          sortedClaims.push(...options.options.map((it) => it.claim.id))
        } else {
          const options = this.createInputOptionsForClaim(claim)
          optionsArray.push(options)
          sortedClaims.push(claim.id)
        }
      }
    }
    return optionsArray
  }

  /**
   * Return the claims the sign-up page draws a field for, in the order they are drawn: each is also
   * the `id` of its control.
   */
  getDrawnClaimIds(claimConfigs: Array<ClaimConfiguration>): Array<string> {
    return this.getOptionsForClaimConfigs(claimConfigs).flatMap((options) =>
      options instanceof ClaimInputGroupOptions ? options.getDrawnClaimIds() : [options.getId()]
    )
  }

  private createInputOptionsForGroup(
    group: SplitClaimGroup,
    claimAndConfigPairs: Array<ClaimConfiguration>
  ): ClaimInputGroupOptions {
    const claimsOptions = claimAndConfigPairs
      .filter((it) => it.group === group)
      .map((claim) => this.createInputOptionsForClaim(claim))
    return new ClaimInputGroupOptions(group, claimsOptions)
  }

  private createInputOptionsForClaim(claim: ClaimConfiguration): ClaimInputFieldOptions {
    return new ClaimInputFieldOptions(claim)
  }
}

export const claimFormServiceKey: InjectionKey<ClaimFormService> = Symbol('ClaimFormService')
