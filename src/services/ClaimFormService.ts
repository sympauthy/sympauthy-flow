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
}

const E164_PHONE_NUMBER = /^\+[1-9]\d{1,14}$/
const E164_PHONE_NUMBER_ERROR = 'Phone number must be in E.164 format (e.g. +15551234567)'

export class ClaimFormService {
  /**
   * Return a list of Yup schema validating the provided claim configurations.
   */
  getSchemasForClaimConfigs(claims: Array<ClaimConfiguration>): Record<string, Schema> {
    const schema: Record<string, Schema> = {}
    for (const claim of claims) {
      schema[claim.id] = this.getSchemaForClaim(claim)
    }
    return schema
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
   */
  getSignUpSchemasForClaimConfigs(claims: Array<ClaimConfiguration>): Record<string, Schema> {
    const schema: Record<string, Schema> = {}
    for (const claim of claims) {
      schema[claim.id] = this.getSignUpSchemaForClaim(claim)
    }
    return schema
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
