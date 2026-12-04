import { onMounted, onUnmounted, type Ref, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useForm } from 'vee-validate'
import { object, string } from 'yup'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { type ErrorApiResponse, getErrorMessage } from '@/client/ErrorApiResponse'
import type { FlowResource } from '@/client/model/FlowResource'
import { useSubmission } from '@/utils/VueUtils'
import { useSubmitButtonFocus } from '@/utils/FocusUtils'

/** The length of the server's TOTP codes, whatever the deployment. */
export const TOTP_CODE_LENGTH = 6

/**
 * Return a TOTP key in groups of four characters, so that it can be read and typed by hand.
 */
export function formatTotpKey(key: string): string {
  return (
    key
      .replace(/\s/g, '')
      .match(/.{1,4}/g)
      ?.join(' ') ?? ''
  )
}

/**
 * Return whether the device's primary input is touch, as a phone's: it cannot scan a QR code shown
 * on its own screen, however wide it is held. It follows the device while the page is open, as a
 * tablet given a mouse.
 */
export function usePrimaryInputTouch(): Ref<boolean> {
  const query = window.matchMedia('(pointer: coarse)')
  const touch = ref(query.matches)
  const onChange = (event: MediaQueryListEvent) => {
    touch.value = event.matches
  }
  onMounted(() => query.addEventListener('change', onChange))
  onUnmounted(() => query.removeEventListener('change', onChange))
  return touch
}

/** What the code boxes of a TOTP page are asked to focus. */
interface CodeField {
  focusFirstEmpty(): void
  focusLast(): void
}

/**
 * The form of a page asking for a TOTP code, submitted with [submitCode].
 *
 * A code missing digits is refused before anything is sent, and focuses the first empty box. A
 * wrong code, refused by the server with [invalidCodeErrorCode], is shown on the boxes and focuses
 * the last one, so that Backspace corrects it from its end. Any other refusal shows in the alert,
 * and gives the submit button back the focus it lost while the code was checked.
 *
 * `codeField` and `submitButton` are the template refs of the boxes and of the submit button.
 */
export function useTotpCodeForm(
  submitCode: (code: string) => Promise<SuccessApiResponse<FlowResource> | ErrorApiResponse>,
  invalidCodeErrorCode: string
) {
  const { t } = useI18n()
  const router = useRouter()

  const codeField = ref<CodeField>()
  const submitErrorMessage = ref<string>()

  const validationSchema = object({
    code: string().required(
      t('components.validation_code_input_field.incomplete', { count: TOTP_CODE_LENGTH })
    )
  })

  const { handleSubmit, defineField, isSubmitting } = useForm({ validationSchema })
  const { busy, moveOn } = useSubmission(router, isSubmitting)
  defineField('code', {
    validateOnBlur: false,
    validateOnChange: false,
    validateOnInput: false,
    validateOnModelUpdate: false
  })
  const { submitButton, readFocus, giveFocusBack } = useSubmitButtonFocus(busy)

  const submit = handleSubmit(
    async (values, ctx) => {
      submitErrorMessage.value = undefined

      const response = await submitCode(values['code'])
      if (response instanceof SuccessApiResponse) {
        await moveOn(response.content.redirect_url)
      } else if (response.errorCode === invalidCodeErrorCode) {
        ctx.setFieldError('code', getErrorMessage(response))
        codeField.value?.focusLast()
      } else {
        // A refusal that is no box's moves no focus, but the one the button lost while it was checked.
        submitErrorMessage.value = getErrorMessage(response)
        giveFocusBack()
      }
    },
    () => {
      codeField.value?.focusFirstEmpty()
    }
  )

  const onSubmit = (event: Event) => {
    // Read before the button is disabled, which takes the focus from it.
    readFocus()
    return submit(event)
  }

  return { codeField, submitButton, busy, submitErrorMessage, onSubmit }
}
