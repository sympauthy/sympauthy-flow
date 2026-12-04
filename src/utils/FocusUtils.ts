import { type ComponentPublicInstance, nextTick, type Ref, ref, watch } from 'vue'
import { type Router, START_LOCATION } from 'vue-router'

// Whether the page on screen was reached from another page of the app.
let reachedFromAnotherPage = false

/**
 * Record, for each page the router draws, whether it was reached from another page of the app.
 */
export function followArrivals(router: Router) {
  router.afterEach((_to, from, failure) => {
    if (!failure) {
      reachedFromAnotherPage = from !== START_LOCATION
    }
  })
}

/**
 * Return whether the page on screen was reached from another page of the app, which puts the focus
 * on its name, rather than by a load of its own address, which keeps the browser's own start.
 */
export function isReachedFromAnotherPage(): boolean {
  return reachedFromAnotherPage
}

/**
 * Return whether the focus has left every element but [element], which a disabled button may keep.
 */
export function isFocusLost(element?: HTMLElement): boolean {
  const activeElement = document.activeElement
  return activeElement === null || activeElement === document.body || activeElement === element
}

/**
 * Give the submit button of a form back the focus it had, once a submission that failed is over:
 * while it is on its way the button cannot be pressed, and does not hold the focus. A person who put
 * the focus elsewhere meanwhile keeps it there.
 *
 * `submitButton` is the template ref of the button, and `wrapSubmit` wraps the form's submit
 * handler, so that whether the button had the focus is read before the submission starts.
 */
export function useSubmitButtonFocus(busy: Ref<boolean>) {
  const submitButton = ref<ComponentPublicInstance>()
  let hadFocus = false
  let giveBack = false

  const element = () => submitButton.value?.$el as HTMLElement | undefined

  /** Read whether the button has the focus before running [submit], which disables it. */
  function wrapSubmit<A extends unknown[], R>(submit: (...args: A) => R): (...args: A) => R {
    return (...args) => {
      const buttonElement = element()
      hadFocus = buttonElement !== undefined && document.activeElement === buttonElement
      return submit(...args)
    }
  }

  /** Give the button back the focus once it can be pressed again, if it had it. */
  function giveFocusBack() {
    giveBack = hadFocus
  }

  watch(busy, async (isBusy) => {
    if (isBusy || !giveBack) {
      return
    }
    giveBack = false
    await nextTick()
    const buttonElement = element()
    if (isFocusLost(buttonElement)) {
      buttonElement?.focus()
    }
  })

  return { submitButton, wrapSubmit, giveFocusBack }
}
