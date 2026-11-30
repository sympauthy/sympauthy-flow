import { computed, type InjectionKey, nextTick, provide, ref, type Ref, watch } from 'vue'
import type { SaErrorSummaryError } from '@sympauthy/design'

/**
 * Whether the form a field is in checks it as the person leaves it, rather than as they type.
 * `useFormErrors` provides it, and `CommonInputField` reads it.
 */
export const checkedOnLeaveKey: InjectionKey<boolean> = Symbol('checkedOnLeave')

/** A form of more fields than this leads with an error summary once it fails. */
const MAX_FIELDS_WITHOUT_SUMMARY = 3

/** The parts of a vee-validate form that `useFormErrors` reads. */
export interface ValidatedForm {
  values: Record<string, unknown>
  errors: Ref<Partial<Record<string, string>>>
  isSubmitting: Ref<boolean>
  validateField(path: string): Promise<unknown>
}

/** What can take the focus on a form that failed: its error summary. */
export interface FocusableSummary {
  focus(): Promise<void>
}

/**
 * The errors a form shows under its fields, and where the focus goes when it fails, as the design
 * system's Focus management has it.
 *
 * A field shows no error while the person types into it until they leave it or submit the form.
 * Once it shows one, it is checked again as it is typed into, so that the error goes as soon as the
 * value is right. An error the server answered under a field goes as soon as the person changes
 * that field, which is then checked as it is typed into, as any field showing an error is.
 *
 * [fields] are the names of the form's fields, in the order they are drawn: each is also the `id` of
 * its control.
 */
export function useFormErrors(form: ValidatedForm, fields: Ref<Array<string>>) {
  provide(checkedOnLeaveKey, true)

  /** The errors the server answered under the fields, by field. */
  const serverErrors = ref<Record<string, string>>({})

  /** The error each field shows, in the order of the fields, as the summary lists them. */
  const shownErrors = computed<Array<SaErrorSummaryError>>(() =>
    fields.value.flatMap((field) => {
      const message = serverErrors.value[field] ?? form.errors.value[field]
      return message ? [{ for: field, message }] : []
    })
  )

  const hasSummary = computed(() => fields.value.length > MAX_FIELDS_WITHOUT_SUMMARY)
  const summary = ref<FocusableSummary>()
  // The summary appears once the form has failed, and is gone once no field shows an error.
  const summaryShown = ref(false)
  watch(shownErrors, (errors) => {
    if (errors.length === 0) {
      summaryShown.value = false
    }
  })
  const summaryErrors = computed(() =>
    hasSummary.value && summaryShown.value ? shownErrors.value : []
  )

  // A field changed while it shows an error is checked again; one showing none waits to be left.
  watch(
    () => fields.value.map((field) => form.values[field]),
    (values, previousValues) => {
      fields.value.forEach((field, index) => {
        if (values[index] === previousValues[index]) {
          return
        }
        if (!shownErrors.value.some((error) => error.for === field)) {
          return
        }
        delete serverErrors.value[field]
        form.validateField(field)
      })
    }
  )

  async function focusFailure() {
    // The fields are disabled while the form is submitting, and a disabled field takes no focus.
    if (form.isSubmitting.value) {
      await new Promise<void>((resolve) => {
        const stop = watch(form.isSubmitting, (submitting) => {
          if (!submitting) {
            stop()
            resolve()
          }
        })
      })
    }
    await nextTick()
    if (hasSummary.value) {
      await summary.value?.focus()
    } else {
      const first = shownErrors.value[0]
      if (first) {
        document.getElementById(first.for)?.focus()
      }
    }
  }

  /**
   * Call once the form failed over its fields, from its own checks or with the errors the server
   * answered under them: the summary appears on a long form and takes the focus, and the first
   * invalid field takes it on a shorter one.
   *
   * The focus moves once the submission is over, which waits for the submit handler calling this to
   * return: so it is not awaited.
   */
  function onFieldsFailed(errors?: Record<string, string>) {
    if (errors) {
      serverErrors.value = errors
    }
    summaryShown.value = true
    void focusFailure()
  }

  return { serverErrors, shownErrors, summary, summaryErrors, onFieldsFailed }
}
