import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { ErrorApiResponse } from '@/client/ErrorApiResponse'
import type { FlowStepResource } from '@/client/model/FlowStepResource'
import { toValue } from 'vue'
import { followStepRedirect, useStepLoad } from '@/utils/StepUtils'
import { type BackOptions, useBack } from '@/utils/BackUtils'
import type { Router } from 'vue-router'

const replace = vi.fn()

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ replace })
}))

// The page's way back, built from what the step load holds.
vi.mock('@/utils/BackUtils', () => ({
  useBack: vi.fn(() => ({}))
}))

// The page's hooks, run by a test as the page opens and is left.
let mounted: () => Promise<void>
let unmounted: () => void
vi.mock('vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue')>()),
  onMounted: (hook: () => Promise<void>) => (mounted = hook),
  onUnmounted: (hook: () => void) => (unmounted = hook)
}))

type Step = FlowStepResource & { login?: string }

describe('useStepLoad', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { location: { origin: 'https://auth.example.com' } })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    replace.mockReset()
    vi.mocked(useBack).mockClear()
  })

  function setUp(
    answer: SuccessApiResponse<Step> | ErrorApiResponse,
    withOnError = false,
    busy = false
  ) {
    const onLoaded = vi.fn()
    const onError = vi.fn()
    const load = useStepLoad(() => Promise.resolve(answer), onLoaded, {
      onError: withOnError ? onError : undefined,
      busy: () => busy
    })
    const backOptions = vi.mocked(useBack).mock.calls[0]![0] as BackOptions
    return { ...load, onLoaded, onError, backOptions }
  }

  it('hands the step to the page, and stops loading', async () => {
    const step = { login: 'alice', cancel_url: 'https://auth.example.com/api/v1/flow/cancel' }
    const load = setUp(new SuccessApiResponse(step))
    expect(load.isLoading.value).toBe(true)

    await mounted()

    expect(load.onLoaded).toHaveBeenCalledExactlyOnceWith(step)
    expect(load.isLoading.value).toBe(false)
    expect(load.cancelUrl.value).toBe('https://auth.example.com/api/v1/flow/cancel')
    expect(replace).not.toHaveBeenCalled()
  })

  it('sends the person to the step the session stands on in its place, and stays loading', async () => {
    const load = setUp(new SuccessApiResponse({ redirect_url: 'https://auth.example.com/claims' }))

    await mounted()

    expect(replace).toHaveBeenCalledExactlyOnceWith({ path: '/claims', force: true })
    expect(load.onLoaded).not.toHaveBeenCalled()
    expect(load.isLoading.value).toBe(true)
  })

  it('shows a failed load', async () => {
    const load = setUp(new ErrorApiResponse('flow.expired', 'details', 'The session expired.'))

    await mounted()

    expect(load.errorMessage.value).toBe('The session expired.')
    expect(load.onLoaded).not.toHaveBeenCalled()
  })

  it('hands a failed load to the page that takes it', async () => {
    const error = new ErrorApiResponse('flow.expired', 'details', 'The session expired.')
    const load = setUp(error, true)

    await mounted()

    expect(load.onError).toHaveBeenCalledExactlyOnceWith(error)
    expect(load.errorMessage.value).toBeUndefined()
  })

  it('does nothing once the page is left', async () => {
    const load = setUp(new SuccessApiResponse({ redirect_url: 'https://auth.example.com/claims' }))

    const loading = mounted()
    unmounted()
    await loading

    expect(replace).not.toHaveBeenCalled()
    expect(load.onLoaded).not.toHaveBeenCalled()
  })

  it('loads the step again, handing the page the new one', async () => {
    const answers = [
      new SuccessApiResponse<Step>({ login: 'alice' }),
      new SuccessApiResponse<Step>({ login: 'bob', back_url: 'https://auth.example.com/back' })
    ]
    const onLoaded = vi.fn()
    const load = useStepLoad(() => Promise.resolve(answers.shift()!), onLoaded)
    const backOptions = vi.mocked(useBack).mock.calls[0]![0] as BackOptions
    await mounted()

    const left = await load.reload()

    expect(left).toBe(false)
    expect(onLoaded).toHaveBeenLastCalledWith({
      login: 'bob',
      back_url: 'https://auth.example.com/back'
    })
    expect(toValue(backOptions.backUrl)).toBe('https://auth.example.com/back')
  })

  it('sends the person on where the step loaded again answers a redirect', async () => {
    const answers = [
      new SuccessApiResponse<Step>({ login: 'alice' }),
      new SuccessApiResponse<Step>({ redirect_url: 'https://auth.example.com/claims' })
    ]
    const onLoaded = vi.fn()
    const load = useStepLoad(() => Promise.resolve(answers.shift()!), onLoaded)
    await mounted()

    const left = await load.reload()

    expect(left).toBe(true)
    expect(replace).toHaveBeenCalledExactlyOnceWith({ path: '/claims', force: true })
    expect(onLoaded).toHaveBeenCalledOnce()
  })

  it('shows a step that fails to load again', async () => {
    const answers = [
      new SuccessApiResponse<Step>({ login: 'alice' }),
      new ErrorApiResponse('flow.expired', 'details', 'The session expired.')
    ]
    const load = useStepLoad(() => Promise.resolve(answers.shift()!), vi.fn())
    await mounted()

    const left = await load.reload()

    expect(left).toBe(false)
    expect(load.errorMessage.value).toBe('The session expired.')
  })

  it('puts away a failed load once the step loads again', async () => {
    const answers = [
      new ErrorApiResponse('api.unknown', 'details', 'Something went wrong.'),
      new SuccessApiResponse<Step>({ login: 'alice' })
    ]
    const onLoaded = vi.fn()
    const load = useStepLoad(() => Promise.resolve(answers.shift()!), onLoaded)
    const backOptions = vi.mocked(useBack).mock.calls[0]![0] as BackOptions
    await mounted()
    expect(load.errorMessage.value).toBe('Something went wrong.')

    await load.reload()

    expect(load.errorMessage.value).toBeUndefined()
    expect(toValue(backOptions.loadFailed)).toBe(false)
    expect(onLoaded).toHaveBeenCalledExactlyOnceWith({ login: 'alice' })
  })

  it('holds Back while the step loads again', async () => {
    let answer: (response: SuccessApiResponse<Step>) => void = () => {}
    const answers = [
      Promise.resolve(new SuccessApiResponse<Step>({ login: 'alice' })),
      new Promise<SuccessApiResponse<Step>>((resolve) => (answer = resolve))
    ]
    const load = useStepLoad(() => answers.shift()!, vi.fn())
    const backOptions = vi.mocked(useBack).mock.calls[0]![0] as BackOptions
    await mounted()

    const reloading = load.reload()
    expect(toValue(backOptions.busy)).toBe(true)
    expect(load.isLoading.value).toBe(false)

    answer(new SuccessApiResponse<Step>({ login: 'bob' }))
    await reloading
    expect(toValue(backOptions.busy)).toBe(false)
  })

  it('does nothing once the page is left while the step loads again', async () => {
    let answer: (response: SuccessApiResponse<Step>) => void = () => {}
    const answers = [
      Promise.resolve(new SuccessApiResponse<Step>({ login: 'alice' })),
      new Promise<SuccessApiResponse<Step>>((resolve) => (answer = resolve))
    ]
    const onLoaded = vi.fn()
    const load = useStepLoad(() => answers.shift()!, onLoaded)
    await mounted()

    const reloading = load.reload()
    unmounted()
    answer(new SuccessApiResponse<Step>({ redirect_url: 'https://auth.example.com/claims' }))

    expect(await reloading).toBe(true)
    expect(replace).not.toHaveBeenCalled()
    expect(onLoaded).toHaveBeenCalledOnce()
  })

  it("leaves the flow through the step's cancel_url, holding Back", async () => {
    const assign = vi.fn()
    vi.stubGlobal('document', { location: { origin: 'https://auth.example.com', assign } })
    const load = setUp(
      new SuccessApiResponse<Step>({ cancel_url: 'https://auth.example.com/api/v1/flow/cancel' })
    )
    await mounted()

    load.cancel()

    expect(assign).toHaveBeenCalledExactlyOnceWith('https://auth.example.com/api/v1/flow/cancel')
    expect(load.isCancelling.value).toBe(true)
    expect(toValue(load.backOptions.busy)).toBe(true)
  })

  it('leaves nothing where the step carries no cancel_url', async () => {
    const assign = vi.fn()
    vi.stubGlobal('document', { location: { origin: 'https://auth.example.com', assign } })
    const load = setUp(new SuccessApiResponse<Step>({ login: 'alice' }))
    await mounted()

    load.cancel()

    expect(assign).not.toHaveBeenCalled()
    expect(load.isCancelling.value).toBe(false)
  })

  it('gives the page the way back its step answers', async () => {
    const load = setUp(
      new SuccessApiResponse({ back_url: 'https://auth.example.com/api/v1/flow/back?page=claims' })
    )

    await mounted()

    expect(toValue(load.backOptions.backUrl)).toBe(
      'https://auth.example.com/api/v1/flow/back?page=claims'
    )
  })

  it("counts the step load and the page's own requests as busy, for Back", async () => {
    const loading = setUp(new SuccessApiResponse({}))
    expect(toValue(loading.backOptions.busy)).toBe(true)
    await mounted()
    expect(toValue(loading.backOptions.busy)).toBe(false)

    vi.mocked(useBack).mockClear()
    const submitting = setUp(new SuccessApiResponse({}), false, true)
    await mounted()
    expect(toValue(submitting.backOptions.busy)).toBe(true)
  })

  it('tells Back of a step that could not be loaded', async () => {
    const load = setUp(new ErrorApiResponse('flow.expired', 'details', 'The session expired.'))

    await mounted()

    expect(toValue(load.backOptions.loadFailed)).toBe(true)
  })
})

describe('followStepRedirect', () => {
  const router = { replace } as unknown as Router

  beforeEach(() => {
    vi.stubGlobal('document', { location: { origin: 'https://auth.example.com' } })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    replace.mockReset()
  })

  it("sends the person to the step the session stands on, in the page's place", async () => {
    const followed = await followStepRedirect(router, {
      redirect_url: 'https://auth.example.com/sign-in?state=abc'
    })

    expect(followed).toBe(true)
    expect(replace).toHaveBeenCalledExactlyOnceWith({
      path: '/sign-in',
      query: { state: 'abc' },
      force: true
    })
  })

  it('leaves the page where the step answers no redirect', async () => {
    const followed = await followStepRedirect(router, {
      cancel_url: 'https://auth.example.com/api/v1/flow/cancel'
    })

    expect(followed).toBe(false)
    expect(replace).not.toHaveBeenCalled()
  })
})
