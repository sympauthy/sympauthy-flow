import type { PasswordRuleResource } from '@/client/model/PasswordRuleResource'
import { isStringNotBlankNorEmpty } from '@/utils/StringUtils'
import { translatePluralMessage } from '@/i18n'

/** A rule a step publishes that the page knows how to word and to check. */
export interface PasswordRule {
  code: 'min_length' | 'max_length'
  value: number
}

const KNOWN_CODES: Array<PasswordRule['code']> = ['min_length', 'max_length']

/**
 * Return the rules the page words and checks, in the order the step publishes them.
 *
 * A rule whose code the page does not know is left out: the server refuses a password breaking it,
 * and that refusal shows as any other.
 */
export function getPasswordRules(
  rules: Array<PasswordRuleResource> | undefined
): Array<PasswordRule> {
  return (rules ?? []).flatMap((rule) => {
    const code = KNOWN_CODES.find((it) => it === rule.code)
    if (code === undefined || rule.type !== 'integer' || !Number.isInteger(rule.value)) {
      return []
    }
    return [{ code, value: rule.value as number }]
  })
}

/**
 * Return the length of the password as the server counts it: in Unicode code points, once put in
 * Normalization Form C, so that an accent typed as a letter and a combining mark counts once.
 */
export function getPasswordLength(password: string): number {
  return Array.from(password.normalize('NFC')).length
}

/**
 * Return whether the password meets the rule.
 *
 * A blank password meets none: the server refuses it before it asks the rules.
 */
export function isPasswordRuleMet(rule: PasswordRule, password: string | undefined): boolean {
  if (!isStringNotBlankNorEmpty(password)) {
    return false
  }
  const length = getPasswordLength(password)
  switch (rule.code) {
    case 'min_length':
      return length >= rule.value
    case 'max_length':
      return length <= rule.value
  }
}

/** Return the line listing the rule under the password field, as "At least 15 characters". */
export function getPasswordRuleLabel(rule: PasswordRule): string {
  return translatePluralMessage(`components.password_rules.${rule.code}.label`, rule.value)
}

/** Return the error of a password breaking the rule, as "Use at least 15 characters". */
export function getPasswordRuleError(rule: PasswordRule): string {
  return translatePluralMessage(`components.password_rules.${rule.code}.error`, rule.value)
}
