import { afterEach, describe, expect, it, vi } from 'vitest'
import { markRaw, nextTick, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { followArrivals, isReachedFromAnotherPage, useSubmitButtonFocus } from '@/utils/FocusUtils'

describe('isReachedFromAnotherPage', () => {
  function makeTestRouter() {
    const component = { template: '<div />' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/first', component },
        { path: '/second', component },
        { path: '/refused', component, beforeEnter: () => false }
      ]
    })
    followArrivals(router)
    return router
  }

  it('is false for the page the app opens on', async () => {
    const router = makeTestRouter()

    await router.push('/first')

    expect(isReachedFromAnotherPage()).toBe(false)
  })

  it('is true for a page reached from another', async () => {
    const router = makeTestRouter()
    await router.push('/first')

    await router.push('/second')

    expect(isReachedFromAnotherPage()).toBe(true)
  })

  it('stays as it was when a navigation is refused', async () => {
    const router = makeTestRouter()
    await router.push('/first')

    await router.push('/refused')

    expect(isReachedFromAnotherPage()).toBe(false)
  })
})

describe('useSubmitButtonFocus', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function setUp(focused: 'button' | 'other') {
    const body = {}
    const other = {}
    const button = { focus: vi.fn() }
    const document = { body, activeElement: focused === 'button' ? button : (other as unknown) }
    vi.stubGlobal('document', document)

    const busy = ref(false)
    const focus = useSubmitButtonFocus(busy)
    // Raw, as Vue sets a component's instance: a reactive proxy of the element is not the element.
    focus.submitButton.value = markRaw({ $el: button }) as never
    return { busy, button, document, body, other, ...focus }
  }

  // The watcher on `busy`, then the render it waits for.
  const settle = () => new Promise((resolve) => setTimeout(resolve))

  // A disabled button does not hold the focus, which goes to the page.
  async function submit(context: ReturnType<typeof setUp>, fails: boolean) {
    context.readFocus()
    context.busy.value = true
    context.document.activeElement = context.body
    await nextTick()
    if (fails) {
      context.giveFocusBack()
    }
    context.busy.value = false
    await settle()
  }

  it('gives the button back the focus once a failed submission is over', async () => {
    const context = setUp('button')

    await submit(context, true)

    expect(context.button.focus).toHaveBeenCalledOnce()
  })

  it('gives no focus to a button that did not have it', async () => {
    const context = setUp('other')

    await submit(context, true)

    expect(context.button.focus).not.toHaveBeenCalled()
  })

  it('gives no focus after a submission that did not fail on the page', async () => {
    const context = setUp('button')

    await submit(context, false)

    expect(context.button.focus).not.toHaveBeenCalled()
  })

  it('leaves the focus where the person put it meanwhile', async () => {
    const context = setUp('button')
    context.readFocus()
    context.busy.value = true
    await nextTick()
    context.giveFocusBack()
    context.document.activeElement = context.other

    context.busy.value = false
    await settle()

    expect(context.button.focus).not.toHaveBeenCalled()
  })
})
