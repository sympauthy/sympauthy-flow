import { describe, expect, it, vi } from 'vitest'
import { followPickerLeaving, startsOnDetected } from '@/utils/PickerUtils'

describe('followPickerLeaving', () => {
  // Stand-ins for the elements: the field's button, an option of the list it opened, and another
  // field of the page.
  const field = { contains: (node: unknown) => node === field, closest: () => null }
  const option = { contains: () => false, closest: () => ({}) }
  const other = { contains: () => false, closest: () => null }

  function makeRoot() {
    const listeners = new Map<string, (event: Event) => void>()
    return {
      listeners,
      addEventListener: (type: string, listener: (event: Event) => void) =>
        listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type)
    }
  }

  const focusOut = (relatedTarget: unknown) =>
    ({ currentTarget: field, relatedTarget }) as unknown as FocusEvent
  const event = (target: unknown) => ({ target }) as unknown as Event

  it('marks the field left as the focus goes elsewhere than its list', () => {
    const onLeft = vi.fn()
    followPickerLeaving(onLeft, makeRoot() as unknown as EventTarget).onFocusOut(focusOut(other))
    expect(onLeft).toHaveBeenCalledTimes(1)
  })

  it('marks the field left by a press elsewhere while its list holds the focus', () => {
    const onLeft = vi.fn()
    const root = makeRoot()
    followPickerLeaving(onLeft, root as unknown as EventTarget).onFocusOut(focusOut(option))
    expect(onLeft).not.toHaveBeenCalled()

    root.listeners.get('focusin')?.(event(option))
    expect(onLeft).not.toHaveBeenCalled()

    root.listeners.get('pointerdown')?.(event(other))
    expect(onLeft).toHaveBeenCalledTimes(1)
    expect(root.listeners.size).toBe(0)
  })

  it('does not mark the field left when its list gives it the focus back', () => {
    const onLeft = vi.fn()
    const root = makeRoot()
    followPickerLeaving(onLeft, root as unknown as EventTarget).onFocusOut(focusOut(option))
    root.listeners.get('focusin')?.(event(field))
    expect(onLeft).not.toHaveBeenCalled()
    expect(root.listeners.size).toBe(0)
  })

  it('stops following once the field is gone', () => {
    const root = makeRoot()
    const leaving = followPickerLeaving(vi.fn(), root as unknown as EventTarget)
    leaving.onFocusOut(focusOut(option))
    leaving.stop()
    expect(root.listeners.size).toBe(0)
  })
})

describe('startsOnDetected', () => {
  const claim = { id: 'zoneinfo', name: 'Time zone', type: 'timezone', required: false }

  it('starts the standard claim on what the device knows when the step answers it nothing', () => {
    expect(startsOnDetected(claim, 'zoneinfo')).toBe(true)
  })

  it('keeps a value or a suggestion the step answers, a locked claim, and any other claim', () => {
    expect(startsOnDetected({ ...claim, value: 'Asia/Tokyo' }, 'zoneinfo')).toBe(false)
    expect(startsOnDetected({ ...claim, suggested_value: 'Asia/Tokyo' }, 'zoneinfo')).toBe(false)
    expect(startsOnDetected({ ...claim, locked: true }, 'zoneinfo')).toBe(false)
    expect(startsOnDetected({ ...claim, id: 'office_zone' }, 'zoneinfo')).toBe(false)
  })
})
