import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, type EffectScope } from 'vue'
import type { FormContext } from 'vee-validate'
import { formatTotpKey, useTotpCodeForm } from '@/utils/TotpUtils'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { ErrorApiResponse } from '@/client/ErrorApiResponse'
import type { FlowResource } from '@/client/model/FlowResource'

const push = vi.fn()

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push, currentRoute: { value: { fullPath: '/mfa/totp?state=abc' } } })
}))

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key })
}))

// The form the composable makes, so that a test can type a code and read the boxes' error.
let form: FormContext
vi.mock('vee-validate', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vee-validate')>()
  return {
    ...actual,
    useForm: (...args: Parameters<typeof actual.useForm>) => (form = actual.useForm(...args))
  }
})

describe('formatTotpKey', () => {
  it('groups a key by four characters', () => {
    expect(formatTotpKey('UAQX44JJOWZXB6O4BAHI7WENHIRQJ6Q5')).toBe(
      'UAQX 44JJ OWZX B6O4 BAHI 7WEN HIRQ J6Q5'
    )
  })

  it('leaves the last group shorter when the key does not fill it', () => {
    expect(formatTotpKey('UAQX44JJOW')).toBe('UAQX 44JJ OW')
  })

  it('groups again a key that already has spaces', () => {
    expect(formatTotpKey('UA QX44 JJ')).toBe('UAQX 44JJ')
  })

  it('draws nothing for an empty key', () => {
    expect(formatTotpKey('')).toBe('')
  })
})

describe('useTotpCodeForm', () => {
  const invalidCode = 'flow.mfa.totp.enroll.invalid_code'
  let scope: EffectScope

  beforeEach(() => {
    vi.stubGlobal('document', { location: { origin: 'https://auth.example.com' } })
    // The form library provides its form to the components under it, and there are none here.
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    scope = effectScope()
  })

  afterEach(() => {
    scope.stop()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    push.mockReset()
  })

  function setUp(answer: SuccessApiResponse<FlowResource> | ErrorApiResponse) {
    const submitCode = vi.fn().mockResolvedValue(answer)
    const codeForm = scope.run(() => useTotpCodeForm(submitCode, invalidCode))!
    const codeField = { focusFirstEmpty: vi.fn(), focusLast: vi.fn() }
    codeForm.codeField.value = codeField
    return { ...codeForm, submitCode, codeField }
  }

  it('moves the person on when the code is accepted', async () => {
    const context = setUp(new SuccessApiResponse({ redirect_url: 'https://auth.example.com/next' }))
    form.setFieldValue('code', '123456')

    await context.onSubmit()

    expect(context.submitCode).toHaveBeenCalledExactlyOnceWith('123456')
    expect(push).toHaveBeenCalledOnce()
    expect(context.submitErrorMessage.value).toBeUndefined()
    expect(context.codeField.focusLast).not.toHaveBeenCalled()
  })

  it('shows a wrong code on the boxes, and focuses the last one', async () => {
    const context = setUp(new ErrorApiResponse(invalidCode, 'details', 'The code is wrong.'))
    form.setFieldValue('code', '123456')

    await context.onSubmit()

    expect(form.errors.value.code).toBe('The code is wrong.')
    expect(context.codeField.focusLast).toHaveBeenCalledOnce()
    expect(context.submitErrorMessage.value).toBeUndefined()
  })

  it('shows any other refusal in the alert, and moves no box', async () => {
    const context = setUp(new ErrorApiResponse('api.unknown', 'details', 'Something failed.'))
    form.setFieldValue('code', '123456')

    await context.onSubmit()

    expect(context.submitErrorMessage.value).toBe('Something failed.')
    expect(form.errors.value.code).toBeUndefined()
    expect(context.codeField.focusLast).not.toHaveBeenCalled()
    expect(context.codeField.focusFirstEmpty).not.toHaveBeenCalled()
  })

  it('refuses a code missing digits without sending it, and focuses the first empty box', async () => {
    const context = setUp(new SuccessApiResponse({ redirect_url: 'https://auth.example.com/next' }))
    form.setFieldValue('code', '')

    await context.onSubmit()

    expect(context.submitCode).not.toHaveBeenCalled()
    expect(form.errors.value.code).toBe('components.validation_code_input_field.incomplete')
    expect(context.codeField.focusFirstEmpty).toHaveBeenCalledOnce()
  })
})
