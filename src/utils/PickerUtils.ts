import { computed, onBeforeUnmount, ref } from 'vue'
import { useField } from 'vee-validate'
import type { ClaimInputFieldOptions, ClaimWithValues } from '@/services/ClaimFormService'
import { useFieldChecks } from '@/utils/FormUtils'

/** What `usePickerField` reads of a picker's props. */
export interface PickerFieldProps {
  options: ClaimInputFieldOptions
  errorMessage?: string
  /** A line under the field, for what its label does not say. */
  hint?: string
}

/** Return whether [target] is in a picker's list, which the combobox draws in a dialog. */
function isInList(target: EventTarget | null): boolean {
  return (target as Element | null)?.closest?.('[role="dialog"]') != null
}

/**
 * Follow the focus leaving a picker's field, calling [onLeft] once the person has left it. The
 * returned `onFocusOut` listens on the field, and `stop` is called once the field is gone.
 *
 * Opening the list moves the focus into it, which is not leaving the field. The list gives the field
 * the focus back when it is closed with Escape or a pick, but not when a press elsewhere dismisses
 * it: so while the list holds the focus, the first focus or press landing outside both the list and
 * the field is the field's leaving.
 */
export function followPickerLeaving(onLeft: (event: Event) => void, root: EventTarget = document) {
  let field: Node | null = null
  let stopWatching: (() => void) | undefined

  function stop() {
    stopWatching?.()
    stopWatching = undefined
  }

  function watchList() {
    stop()
    const onEvent = (event: Event) => {
      if (isInList(event.target)) {
        return
      }
      stop()
      if (!field?.contains(event.target as Node | null)) {
        onLeft(event)
      }
    }
    root.addEventListener('focusin', onEvent, true)
    root.addEventListener('pointerdown', onEvent, true)
    stopWatching = () => {
      root.removeEventListener('focusin', onEvent, true)
      root.removeEventListener('pointerdown', onEvent, true)
    }
  }

  function onFocusOut(event: FocusEvent) {
    field = event.currentTarget as Node | null
    if (isInList(event.relatedTarget)) {
      watchList()
    } else {
      onLeft(event)
    }
  }

  return { onFocusOut, stop }
}

/**
 * Return whether a claim starts on what the person's device knows, as its time zone: only the
 * standard claim [id], and only when the step answers it neither a value nor a suggested one. A
 * deployment's own claim of the same type, as an office's time zone, is not the device's.
 */
export function startsOnDetected(claim: ClaimWithValues, id: string): boolean {
  return claim.id === id && !claim.locked && claim.value == null && claim.suggested_value == null
}

/**
 * The field of a picker, as the time zone's or the language's: its value, its error and the line
 * under it, checked as the person leaves it. A picker of the standard claim [detectedClaim] may start
 * on what the device knows, and says [detectedHint] while it holds it.
 */
export function usePickerField(
  props: PickerFieldProps,
  detectedClaim: string,
  detectedHint: () => string
) {
  const { checkedOnChange, left } = useFieldChecks()

  // we don't provide any rules here because we are using form-level validation
  // https://vee-validate.logaretm.com/v4/guide/validation#form-level-validation
  const { value, errorMessage, handleBlur, handleChange, setValue } = useField<string | undefined>(
    () => props.options.claim.id,
    undefined,
    {
      validateOnValueUpdate: checkedOnChange
    }
  )

  const error = computed(() => props.errorMessage ?? errorMessage.value)

  // The device's value the field started on, where it started on one.
  const detected = ref<string>()
  const hint = computed(() =>
    detected.value !== undefined && value.value === detected.value ? detectedHint() : props.hint
  )

  /** Start the field on [suggested], the device's value as the list names it, where it may. */
  function startOnDetected(suggested: string | undefined) {
    if (suggested && startsOnDetected(props.options.claim, detectedClaim)) {
      detected.value = suggested
      setValue(suggested, false)
    }
  }

  /** Take the value the person picks, checked as the field's other changes are. */
  function pick(picked: string) {
    handleChange(picked, checkedOnChange)
  }

  const leaving = followPickerLeaving((event) => left(event, handleBlur))
  onBeforeUnmount(leaving.stop)

  return { value, error, hint, pick, startOnDetected, onFocusOut: leaving.onFocusOut }
}
