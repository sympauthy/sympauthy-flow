import {
  computed,
  inject,
  type InjectionKey,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  type Ref,
  watch
} from 'vue'
import type { SaErrorSummaryError } from '@sympauthy/design'
import {
  type ErrorApiResponse,
  getErrorMessage,
  getErrorMessageForProperties
} from '@/client/ErrorApiResponse'
import { getOwn } from '@/utils/ObjectUtils'

/** A form checking its fields as the person leaves them, rather than as they type. */
export interface CheckedOnLeave {
  /**
   * Run [check], the check of a field just left, once the mouse press that left it is over: the
   * error it draws moves what is under the pointer, and would otherwise take the click the press
   * was for.
   */
  afterPress(check: () => void): void
}

/**
 * The form a field is in, when it checks its fields as the person leaves them. `useFormErrors`
 * provides it, and `CommonInputField` reads it.
 */
export const checkedOnLeaveKey: InjectionKey<CheckedOnLeave> = Symbol('checkedOnLeave')

/** vee-validate's `handleBlur` of a field, which checks it when [shouldValidate] is true. */
type HandleBlur = (event?: Event, shouldValidate?: boolean) => void

/**
 * How a field is checked, read by the field from the form it is in: as it changes, or, on a form
 * checking its fields as the person leaves them, as it is left.
 */
export function useFieldChecks() {
  const checkedOnLeave = inject(checkedOnLeaveKey, undefined)
  return {
    /**
     * The form the field is in, when it checks its fields as the person leaves them, where it checks
     * a field as it changes only while it shows an error, as `useFormErrors` does.
     */
    checkedOnLeave,
    /** Whether the field is checked each time its value changes: `useField`'s `validateOnValueUpdate`. */
    checkedOnChange: checkedOnLeave === undefined,
    /** Mark the field left once the focus has left it, checking it on a form that checks it then. */
    left(event: Event, handleBlur: HandleBlur) {
      if (checkedOnLeave) {
        checkedOnLeave.afterPress(() => handleBlur(event, true))
      } else {
        handleBlur(event)
      }
    }
  }
}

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
  // A mouse press takes the focus out of a field as it goes down, and clicks as it comes up.
  let pressing = false
  let checksAfterPress: Array<() => void> = []
  const onPointerDown = (event: PointerEvent) => {
    pressing = event.pointerType === 'mouse'
  }
  const onPointerUp = () => {
    pressing = false
    const checks = checksAfterPress
    checksAfterPress = []
    // Once the click the release makes has been dispatched.
    setTimeout(() => checks.forEach((check) => check()))
  }
  onMounted(() => {
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('pointerup', onPointerUp, true)
    document.addEventListener('pointercancel', onPointerUp, true)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', onPointerDown, true)
    document.removeEventListener('pointerup', onPointerUp, true)
    document.removeEventListener('pointercancel', onPointerUp, true)
  })
  provide(checkedOnLeaveKey, {
    afterPress(check) {
      if (pressing) {
        checksAfterPress.push(check)
      } else {
        check()
      }
    }
  })

  /** The errors the server answered under the fields, by field. */
  const serverErrors = ref<Record<string, string>>({})

  /** The error each field shows, in the order of the fields, as the summary lists them. */
  const shownErrors = computed<Array<SaErrorSummaryError>>(() =>
    fields.value.flatMap((field) => {
      const message = getOwn(serverErrors.value, field) ?? getOwn(form.errors.value, field)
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
    // With no field showing an error, there is nothing to list, and nothing to focus.
    if (shownErrors.value.length === 0) {
      return
    }
    summaryShown.value = true
    void focusFailure()
  }

  /**
   * Call once the server refused the form: an error it answers under a field stands there, as
   * `onFieldsFailed` draws it, and any other is the alert's. Return what the alert says, or
   * undefined for none: the server's general description only restates the fields' errors when a
   * field shows one, and is said where none does.
   */
  function onRefused(response: ErrorApiResponse): string | undefined {
    const propertyErrors = Object.entries(getErrorMessageForProperties(response) ?? {})
    const fieldErrors = propertyErrors.filter(([field]) => fields.value.includes(field))
    const otherErrors = propertyErrors.filter(([field]) => !fields.value.includes(field))
    if (fieldErrors.length === 0) {
      serverErrors.value = {}
      return getErrorMessage(response)
    }
    onFieldsFailed(Object.fromEntries(fieldErrors))
    return otherErrors.map(([, message]) => message).join(' ') || undefined
  }

  return { serverErrors, shownErrors, summary, summaryErrors, onFieldsFailed, onRefused }
}
