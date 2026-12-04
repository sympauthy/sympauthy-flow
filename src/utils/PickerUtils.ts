import type { ClaimWithValues } from '@/services/ClaimFormService'

/**
 * Return whether the focus leaving the field of a picker, as the time zone's, leaves the field.
 * Opening its list moves the focus into the list, drawn in a dialog, which is not leaving it.
 */
export function isLeavingPicker(event: FocusEvent): boolean {
  const target = event.relatedTarget
  return !(target instanceof Element && target.closest('[role="dialog"]') !== null)
}

/**
 * Return whether a claim starts on what the person's device knows, as its time zone: only the
 * standard claim [id], and only when the step answers it neither a value nor a suggested one. A
 * deployment's own claim of the same type, as an office's time zone, is not the device's.
 */
export function startsOnDetected(claim: ClaimWithValues, id: string): boolean {
  return claim.id === id && !claim.locked && claim.value == null && claim.suggested_value == null
}
