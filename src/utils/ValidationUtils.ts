import { mixed, string } from 'yup'
import { isStringNotBlankNorEmpty } from '@/utils/StringUtils'
import {
  type PasswordRule,
  getPasswordRuleError,
  isPasswordRuleMet
} from '@/utils/PasswordRuleUtils'
import { translateMessage } from '@/i18n'

/**
 * Schema of a text that must hold something other than spaces, a blank one being refused as a
 * missing one is, with [error]. The value is checked, never trimmed: what is sent is what was typed.
 */
export function notBlankString(error: string) {
  return checkedString((value) => (isStringNotBlankNorEmpty(value) ? undefined : error))
}

/**
 * Schema of a text checked by [check], which returns the error of a value, or undefined when it is
 * right. It is given every value, a missing one as an empty text, and its error is the field's only
 * one, so that a field shows the first thing to fix rather than whichever check answered first.
 */
export function checkedString(check: (value: string) => string | undefined) {
  return string().test({
    name: 'checked',
    test: (value, context) => {
      const error = check(value ?? '')
      return error === undefined || context.createError({ message: error })
    }
  })
}

/**
 * Schema of a value of any type checked by [check], as `checkedString` checks a text: [check] is
 * given every value, a missing one included, and its error is the field's only one.
 */
export function checkedValue(check: (value: unknown) => string | undefined) {
  return mixed().test({
    name: 'checked',
    test: (value, context) => {
      const error = check(value)
      return error === undefined || context.createError({ message: error })
    }
  })
}

/**
 * Return whether the value is an email address by the rule the server holds it to: its
 * surrounding whitespace set aside, one `@` separating two parts, neither empty nor only whitespace.
 */
export function isEmailAddress(value: string): boolean {
  const parts = value.trim().split('@')
  return parts.length === 2 && parts.every((part) => isStringNotBlankNorEmpty(part))
}

/**
 * Return whether the value is a phone number by the rule the server holds it to: its surrounding
 * whitespace set aside, a `+` followed by up to 15 digits, as E.164 writes one.
 */
export function isPhoneNumber(value: string): boolean {
  return /^\+[0-9]{1,15}$/.test(value.trim())
}

/**
 * Schema of a password the person chooses: refused blank, then held to each of the [rules] in
 * their order.
 */
export function chosenPasswordSchema(rules: Array<PasswordRule>) {
  return checkedString((value) => {
    if (!isStringNotBlankNorEmpty(value)) {
      return translateMessage('form_errors.password_required')
    }
    const broken = rules.find((rule) => !isPasswordRuleMet(rule, value))
    return broken && getPasswordRuleError(broken)
  })
}
