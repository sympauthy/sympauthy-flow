import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, type HistoryState, type RouteLocationNamedRaw } from 'vue-router'
import { makeErrorReason, makeErrorRoute, makeRouter } from '@/router'
import type { SessionContextService } from '@/services/SessionContextService'

function makeTestRouter(entry?: { path: string; historyState?: HistoryState }) {
  const load = vi.fn<SessionContextService['load']>().mockResolvedValue()
  const history = createMemoryHistory()
  if (entry !== undefined) {
    history.replace(entry.path, entry.historyState)
  }
  const router = makeRouter({ load } as unknown as SessionContextService, history)
  return { router, load }
}

describe('the context guard', () => {
  it('loads the context of the state a step is reached with', async () => {
    const { router, load } = makeTestRouter()

    await router.push('/sign-in?state=abc')

    expect(load).toHaveBeenCalledExactlyOnceWith('abc')
  })

  it('loads no context for a page reached with no state', async () => {
    const { router, load } = makeTestRouter()

    await router.push('/sign-in')

    expect(router.currentRoute.value.name).toBe('Error')
    expect(load).not.toHaveBeenCalled()
  })

  it('loads the context once, for the step the state is carried over to', async () => {
    const { router, load } = makeTestRouter()
    await router.push('/sign-in?state=abc')
    load.mockClear()

    await router.push('/sign-up')

    expect(router.currentRoute.value.fullPath).toBe('/sign-up?state=abc')
    expect(load).toHaveBeenCalledExactlyOnceWith('abc')
  })

  it('loads the context of the state the error page was sent with, when it is opened again', async () => {
    const { router, load } = makeTestRouter({
      path: '/error',
      historyState: { error: makeErrorReason('unknown'), state: 'abc' }
    })

    await router.push('/error')

    expect(load).toHaveBeenCalledExactlyOnceWith('abc')
  })

  it('reads no state from the history of the page that sends the person to the error page', async () => {
    const { router, load } = makeTestRouter()
    await router.push('/sign-in?state=abc')
    // The error page's own entry carries the state it was sent with.
    await router.push(makeErrorRoute(makeErrorReason('unknown'), 'abc'))
    load.mockClear()

    // Forced, since the router does not navigate again to the page it is on.
    await router.push({
      ...(makeErrorRoute(makeErrorReason('unknown'), 'def') as RouteLocationNamedRaw),
      force: true
    })

    expect(router.currentRoute.value.name).toBe('Error')
    expect(load).not.toHaveBeenCalled()
  })

  it('loads no context for the error page of a page opened with no state', async () => {
    const { router, load } = makeTestRouter({
      path: '/error',
      historyState: { error: makeErrorReason('state.unauthorized'), state: null }
    })

    await router.push('/error')

    expect(load).not.toHaveBeenCalled()
  })
})
