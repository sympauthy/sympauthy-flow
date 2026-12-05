import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, defineComponent, nextTick, ref, type Ref } from 'vue'
import { backApiKey } from '@/client/api/BackApi'
import { ErrorApiResponse } from '@/client/ErrorApiResponse'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { type Back, type BackOptions, useBack } from '@/utils/BackUtils'
import { markLeft, type PageHistory, registerPage } from '@/utils/HistoryUtils'
import { redirectOrReplace } from '@/utils/VueUtils'

const PAGE = '/claims/validate?media=email&state=abc'
const BACK_URL = 'https://auth.example.com/api/v1/flow/back?page=claims_validation&state=abc'

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ currentRoute: { value: { fullPath: PAGE } } })
}))

const unregister = vi.fn()
vi.mock('@/utils/HistoryUtils', () => ({
  markLeft: vi.fn(),
  registerPage: vi.fn(() => unregister)
}))

vi.mock('@/utils/VueUtils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/VueUtils')>()),
  redirectOrReplace: vi.fn()
}))

// Mounts components without a DOM: useBack needs a page's hooks and injections, and draws nothing.
const { createApp } = createRenderer<object, object>({
  patchProp: () => {},
  insert: () => {},
  remove: () => {},
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText: () => {},
  setElementText: () => {},
  parentNode: () => null,
  nextSibling: () => null
})

/** Resolve the promise a test holds back, standing for a request on its way. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('useBack', () => {
  const goBack = vi.fn()
  let pageshow: ((event: { persisted: boolean }) => void) | undefined

  beforeEach(() => {
    pageshow = undefined
    vi.stubGlobal('window', {
      addEventListener: (type: string, listener: (event: { persisted: boolean }) => void) => {
        if (type === 'pageshow') {
          pageshow = listener
        }
      },
      removeEventListener: () => {}
    })
    vi.mocked(redirectOrReplace).mockResolvedValue(false)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
    goBack.mockReset()
  })

  function mount(options: Partial<BackOptions> & { busy?: Ref<boolean> } = {}) {
    const busy = options.busy ?? ref(false)
    let back!: Back
    const app = createApp(
      defineComponent({
        setup() {
          back = useBack({ backUrl: BACK_URL, loadFailed: false, ...options, busy })
          return () => null
        }
      })
    )
    app.provide(backApiKey, { goBack } as never)
    app.mount({})
    const page = vi.mocked(registerPage).mock.calls[0]![0] as PageHistory
    return { back, busy, page, unmount: () => app.unmount() }
  }

  it("has the browser's Back and Forward ask the page while it is drawn", () => {
    const { unmount } = mount()
    expect(registerPage).toHaveBeenCalledOnce()

    unmount()

    expect(unregister).toHaveBeenCalledOnce()
  })

  it('offers a way back only where the step carries one', () => {
    expect(mount().back.offered).toBe(true)
    vi.mocked(registerPage).mockClear()
    expect(mount({ backUrl: undefined }).back.offered).toBe(false)
    vi.mocked(registerPage).mockClear()
    // The schema lets an absent one through as null.
    expect(mount({ backUrl: null }).back.offered).toBe(false)
  })

  it('goes back, leaving the page behind, and lands in its place', async () => {
    const answer = deferred<SuccessApiResponse<{ redirect_url: string }>>()
    goBack.mockReturnValue(answer.promise)
    const { back } = mount()

    back.press()
    expect(back.goingBack).toBe(true)
    answer.resolve(new SuccessApiResponse({ redirect_url: 'https://auth.example.com/claims/edit' }))
    await settle()

    expect(goBack).toHaveBeenCalledExactlyOnceWith(BACK_URL)
    expect(markLeft).toHaveBeenCalledExactlyOnceWith(PAGE)
    expect(redirectOrReplace).toHaveBeenCalledWith(
      expect.anything(),
      'https://auth.example.com/claims/edit'
    )
    expect(back.goingBack).toBe(false)
  })

  it('stays going back while the browser loads a page outside the app', async () => {
    goBack.mockResolvedValue(new SuccessApiResponse({ redirect_url: 'https://client.example.com' }))
    vi.mocked(redirectOrReplace).mockResolvedValue(true)
    const { back } = mount()

    back.press()
    await settle()

    expect(back.goingBack).toBe(true)
  })

  it('shows a failed back, and puts back the entry the browser moved from', async () => {
    goBack.mockResolvedValue(
      new ErrorApiResponse('flow.expired', 'details', 'The session expired.')
    )
    const { back, page } = mount()
    const restore = vi.fn()

    page.goBack(restore)
    await settle()

    expect(back.errorMessage).toBe('The session expired.')
    expect(restore).toHaveBeenCalledOnce()
    expect(back.goingBack).toBe(false)
    expect(redirectOrReplace).not.toHaveBeenCalled()
  })

  it('fails a back whose answer cannot be read as any other', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    goBack.mockRejectedValue(new SyntaxError('Unexpected token'))
    const { back, page } = mount()
    const restore = vi.fn()

    page.goBack(restore)
    await settle()

    expect(back.errorMessage).toBeDefined()
    expect(restore).toHaveBeenCalledOnce()
    expect(back.goingBack).toBe(false)
  })

  it('sends nothing while another request of the page is on its way', async () => {
    const { back, page, busy } = mount()
    busy.value = true
    const restore = vi.fn()

    expect(back.disabled).toBe(true)
    expect(page.busy()).toBe(true)
    back.press()
    page.goBack(restore)
    await settle()

    expect(goBack).not.toHaveBeenCalled()
    expect(restore).toHaveBeenCalledOnce()
  })

  it('sends nothing once the person leaves the flow', async () => {
    const { back } = mount()

    back.leave()
    back.press()
    await settle()

    expect(back.disabled).toBe(true)
    expect(goBack).not.toHaveBeenCalled()
  })

  it('moves nobody on once the page is left', async () => {
    const answer = deferred<SuccessApiResponse<{ redirect_url: string }>>()
    goBack.mockReturnValue(answer.promise)
    const { back, unmount } = mount()

    back.press()
    unmount()
    answer.resolve(new SuccessApiResponse({ redirect_url: 'https://auth.example.com/sign-in' }))
    await settle()

    expect(markLeft).not.toHaveBeenCalled()
    expect(redirectOrReplace).not.toHaveBeenCalled()
  })

  it('runs what the page does as it goes back', async () => {
    goBack.mockResolvedValue(new SuccessApiResponse({ redirect_url: 'https://auth.example.com' }))
    const onGoBack = vi.fn()
    const { back } = mount({ onGoBack })

    back.press()
    await settle()

    expect(onGoBack).toHaveBeenCalledOnce()
  })

  it("puts a failed back's message away once another action of the page starts", async () => {
    goBack.mockResolvedValue(
      new ErrorApiResponse('flow.expired', 'details', 'The session expired.')
    )
    const { back, busy } = mount()
    back.press()
    await settle()

    busy.value = true
    await nextTick()

    expect(back.errorMessage).toBeUndefined()
  })

  it('can be used again once the browser shows the page from its back-forward cache', async () => {
    goBack.mockResolvedValue(new SuccessApiResponse({ redirect_url: 'https://client.example.com' }))
    vi.mocked(redirectOrReplace).mockResolvedValue(true)
    const { back } = mount()
    back.press()
    await settle()
    back.leave()

    pageshow?.({ persisted: true })

    expect(back.goingBack).toBe(false)
    expect(back.disabled).toBe(false)
  })
})
