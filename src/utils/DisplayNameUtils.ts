import { ref, type Ref, watch } from 'vue'
import { OpenIdClaim } from '@/utils/OpenIdClaim'

/** The parts of a vee-validate form that `useDisplayNameFollowing` reads and writes. */
export interface DisplayNameForm {
  values: Record<string, unknown>
  setFieldValue(field: string, value: unknown, shouldValidate?: boolean): void
}

/**
 * Return the display name filled in from the values of the name parts, given in the order first,
 * middle, last: those holding something, without their surrounding spaces, separated by one space.
 */
export function joinNameParts(values: Array<unknown>): string {
  return values
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter((value) => value !== '')
    .join(' ')
}

/**
 * Fill the display name in from the name parts drawn in its group, as the person types them, until
 * the person edits it: from then on, it keeps what they wrote.
 *
 * [parts] are the name parts drawn in the display name's group, in the order it is filled in from
 * them, and none where it is drawn beside none. [start] is called once the form holds the values
 * the step answers, with whether it answers one for the display name, which is never replaced.
 */
export function useDisplayNameFollowing(form: DisplayNameForm, parts: Ref<Array<string>>) {
  /** Whether the display name is filled in from the name parts. */
  const following = ref(false)
  // The display name last filled in: any other is the person's own.
  let written: string | undefined

  function write() {
    // Left without a value while no part holds one, so that a display name nobody filled in is not
    // sent, as no untouched field is.
    written = joinNameParts(parts.value.map((part) => form.values[part])) || undefined
    form.setFieldValue(OpenIdClaim.NAME, written, false)
  }

  function start(answered: boolean) {
    following.value = parts.value.length > 0 && !answered
    if (following.value) {
      write()
    }
  }

  watch(
    () => parts.value.map((part) => form.values[part]),
    () => {
      if (following.value) {
        write()
      }
    }
  )
  watch(
    () => form.values[OpenIdClaim.NAME],
    (value) => {
      if (following.value && value !== written) {
        following.value = false
      }
    }
  )

  return { following, start }
}
