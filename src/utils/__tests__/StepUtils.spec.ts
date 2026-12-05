import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { ErrorApiResponse } from '@/client/ErrorApiResponse'
import type { FlowStepResource } from '@/client/model/FlowStepResource'
import { useStepLoad } from '@/utils/StepUtils'

const push = vi.fn()

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push })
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
    push.mockReset()
  })

  function setUp(answer: SuccessApiResponse<Step> | ErrorApiResponse, withOnError = false) {
    const onLoaded = vi.fn()
    const onError = vi.fn()
    const load = useStepLoad(
      () => Promise.resolve(answer),
      onLoaded,
      withOnError ? onError : undefined
    )
    return { ...load, onLoaded, onError }
  }

  it('hands the step to the page, and stops loading', async () => {
    const step = { login: 'alice', cancel_url: 'https://auth.example.com/api/v1/flow/cancel' }
    const load = setUp(new SuccessApiResponse(step))
    expect(load.isLoading.value).toBe(true)

    await mounted()

    expect(load.onLoaded).toHaveBeenCalledExactlyOnceWith(step)
    expect(load.isLoading.value).toBe(false)
    expect(load.cancelUrl.value).toBe('https://auth.example.com/api/v1/flow/cancel')
    expect(push).not.toHaveBeenCalled()
  })

  it('sends the person to the step the session stands on, and stays loading', async () => {
    const load = setUp(new SuccessApiResponse({ redirect_url: 'https://auth.example.com/claims' }))

    await mounted()

    expect(push).toHaveBeenCalledOnce()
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

    expect(push).not.toHaveBeenCalled()
    expect(load.onLoaded).not.toHaveBeenCalled()
  })
})
