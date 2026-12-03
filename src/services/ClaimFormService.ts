import { Schema, string } from 'yup'
import type { ClaimConfiguration } from '@/client/model/ClaimConfiguration'
import { OpenIdClaim } from '@/utils/OpenIdClaim'
import { isStringNotBlankNorEmpty } from '@/utils/StringUtils'
import { checkedString, isEmailAddress } from '@/utils/ValidationUtils'
import { translateMessage } from '@/i18n'
import type { ClaimGroup } from '@/client/model/config/ClaimGroup'
import type { InjectionKey } from 'vue'

export interface ClaimInputOptions {
  getId(): string
}

export class ClaimInputFieldOptions implements ClaimInputOptions {
  constructor(readonly claim: ClaimConfiguration) {}

  getId(): string {
    return this.claim.id
  }
}

/**
 * The claims of each group: one claim standing for the whole, such as `name`, and the claims it is
 * split into, such as `given_name` and `family_name`, in the order they are drawn.
 */
const GROUP_CLAIMS: Record<ClaimGroup, { whole: string; parts: Array<string> }> = {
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

/**
 * Whether a claim of a group is drawn whatever the rest of the group: a required one must be filled
 * in, and a locked one shows the person the value the invitation sets.
 */
function isAlwaysDrawn(claim: ClaimConfiguration): boolean {
  return claim.required || claim.locked === true
}

/** A claim as a step answers it: the value it holds or is locked to, and the one suggested. */
export type ClaimWithValues = ClaimConfiguration & {
  collected?: boolean
  value?: string | null
  suggested_value?: string | null
}

export class ClaimInputGroupOptions implements ClaimInputOptions {
  constructor(
    readonly group: ClaimGroup,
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

const E164_PHONE_NUMBER = /^\+[1-9]\d{1,14}$/
const E164_PHONE_NUMBER_ERROR = 'Phone number must be in E.164 format (e.g. +15551234567)'

export class ClaimFormService {
  /**
   * Return a list of Yup schema validating the provided claim configurations.
   */
  getSchemasForClaimConfigs(claims: Array<ClaimConfiguration>): Record<string, Schema> {
    return this.getSchemas(claims, (claim) => this.getSchemaForClaim(claim))
  }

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
   */
  getInitialValues(claims: Array<ClaimWithValues>): Record<string, string> {
    const initialValues: Record<string, string> = {}
    for (const claim of claims) {
      if ((claim.locked || claim.collected) && claim.value != null) {
        initialValues[claim.id] = claim.value
      } else if (!claim.locked && claim.suggested_value != null) {
        initialValues[claim.id] = claim.suggested_value
      }
    }
    return initialValues
  }

  /**
   * Return a Yup schema validating the provided end-user claim.
   *
   * @param claim The end-user claim to validate.
   */
  getSchemaForClaim(claim: ClaimConfiguration): Schema {
    let claimSchema: Schema
    switch (claim.type) {
      case 'email':
        claimSchema = string() //.email()
        break
      case 'string':
        claimSchema = string()
        break
      case 'timezone':
        claimSchema = string()
        break
      case 'date':
        claimSchema = string()
        break
      case 'phone_number':
        claimSchema = string().matches(E164_PHONE_NUMBER, E164_PHONE_NUMBER_ERROR)
        break
    }
    if (claim.required) {
      claimSchema = claimSchema.required()
    }
    return claimSchema.label(claim.name)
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
      if (claim.type === 'phone_number' && !E164_PHONE_NUMBER.test(value)) {
        return E164_PHONE_NUMBER_ERROR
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
   * Return the list of input field and input group to display to the end-user.
   *
   * The list is sorted in the order they must be presented to the end-user.
   */
  getOptionsForClaimConfigs(
    claimConfigs: Array<ClaimConfiguration>
  ): Array<ClaimInputFieldOptions | ClaimInputGroupOptions> {
    const optionsArray: Array<ClaimInputFieldOptions | ClaimInputGroupOptions> = []

    const sortedClaims: Array<string> = []
    for (const claim of claimConfigs) {
      if (!sortedClaims.includes(claim.id)) {
        if (claim.group !== undefined) {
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
   * Return the claims a field is drawn for, in the order they are drawn: each is also the `id` of
   * its control.
   */
  getDrawnClaimIds(claimConfigs: Array<ClaimConfiguration>): Array<string> {
    return this.getOptionsForClaimConfigs(claimConfigs).flatMap((options) =>
      options instanceof ClaimInputGroupOptions ? options.getDrawnClaimIds() : [options.getId()]
    )
  }

  private createInputOptionsForGroup(
    group: ClaimGroup,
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
