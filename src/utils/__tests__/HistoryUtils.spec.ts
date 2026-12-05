import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import { makeRouter } from '@/router'
import type { SessionContextService } from '@/services/SessionContextService'
import {
  decidePop,
  markLeft,
  pageKey,
  type PageHistory,
  registerPage,
  resetHistoryForTest
} from '@/utils/HistoryUtils'

type Info = Parameters<typeof decidePop>[2]

const back = { delta: -1 } as Info
const forward = { delta: 1 } as Info

function makePage(overrides: Partial<PageHistory> = {}): PageHistory {
  return {
    loadFailed: () => false,
    busy: () => false,
    offersBack: () => false,
    goBack: vi.fn(),
    ...overrides
  }
}

function decide(page: PageHistory | undefined, to: string, info: Info) {
  const onForward = vi.fn()
  const onHold = vi.fn()
  decidePop(page, to, info, onForward, onHold)
  return { forwarded: onForward.mock.calls.length > 0, held: onHold.mock.calls.length > 0 }
}

afterEach(() => {
  resetHistoryForTest()
})

describe('pageKey', () => {
  it('names a page by its path and its query, but for the state', () => {
    expect(pageKey('/claims/validate?state=abc&media=email')).toBe('/claims/validate?media=email')
  })

  it('names a page the same whatever the order of its query', () => {
    expect(pageKey('/a?b=1&a=2')).toBe(pageKey('/a?a=2&b=1'))
  })
})

describe('decidePop', () => {
  it('lets the browser through where no page is drawn', () => {
    expect(decide(undefined, '/sign-in?state=abc', back)).toEqual({ forwarded: true, held: false })
  })

  it('lets the browser through on a page whose step could not be loaded', () => {
    markLeft('/sign-in?state=abc')
    const page = makePage({ loadFailed: () => true, busy: () => true })

    expect(decide(page, '/sign-in?state=abc', back)).toEqual({ forwarded: true, held: false })
  })

  it('holds the browser while a request of the page is on its way', () => {
    const page = makePage({ busy: () => true, offersBack: () => true })

    expect(decide(page, '/sign-up?state=abc', back)).toEqual({ forwarded: false, held: true })
    expect(decide(page, '/sign-up?state=abc', forward)).toEqual({ forwarded: false, held: true })
    expect(page.goBack).not.toHaveBeenCalled()
  })

  it("sends the page's back for the browser's Back, whichever entry it moved to", () => {
    const page = makePage({ offersBack: () => true })

    expect(decide(page, '/sign-up?state=abc', back)).toEqual({ forwarded: false, held: false })
    expect(page.goBack).toHaveBeenCalledOnce()
  })

  it("never sends a back for the browser's Forward", () => {
    const page = makePage({ offersBack: () => true })

    expect(decide(page, '/sign-up?state=abc', forward)).toEqual({ forwarded: true, held: false })
    expect(page.goBack).not.toHaveBeenCalled()
  })

  it('holds the browser where it would show a page of a step the session has left', () => {
    markLeft('/claims/edit?state=abc')
    const page = makePage()

    expect(decide(page, '/claims/edit?state=abc', back)).toEqual({ forwarded: false, held: true })
    expect(decide(page, '/claims/edit?state=abc', forward)).toEqual({
      forwarded: false,
      held: true
    })
  })

  it('lets the browser show a page the person went on from by a link', () => {
    const page = makePage()

    expect(decide(page, '/sign-in?state=abc', back)).toEqual({ forwarded: true, held: false })
  })
})

describe('the history gate', () => {
  function makeTestRouter() {
    const load = vi.fn<SessionContextService['load']>().mockResolvedValue()
    const history = createMemoryHistory()
    const router = makeRouter({ load } as unknown as SessionContextService, history)
    return { router, history }
  }

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

  it("keeps the person on the page where the browser's Back would show a step left", async () => {
    const { router, history } = makeTestRouter()
    await router.push('/claims/edit?state=abc')
    markLeft(router.currentRoute.value.fullPath)
    await router.push('/claims/validate?media=email&state=abc')
    registerPage(makePage())

    history.go(-1)
    await settle()

    expect(router.currentRoute.value.name).toBe('ValidateClaims')
    expect(history.location).toBe('/claims/validate?media=email&state=abc')
  })

  it("shows the page before where the browser's Back shows a page still applying", async () => {
    const { router, history } = makeTestRouter()
    await router.push('/sign-in?state=abc')
    await router.push('/sign-up?state=abc')
    registerPage(makePage())

    history.go(-1)
    await settle()

    expect(router.currentRoute.value.name).toBe('SignIn')
  })

  it('forgets a step left once the session stands on it again', async () => {
    const { router, history } = makeTestRouter()
    await router.push('/claims/edit?state=abc')
    markLeft(router.currentRoute.value.fullPath)
    await router.push('/claims/validate?media=email&state=abc')
    await router.push('/claims/edit?state=abc')
    await router.push('/sign-in?state=abc')
    registerPage(makePage())

    history.go(-1)
    await settle()

    expect(router.currentRoute.value.name).toBe('CollectClaims')
  })
})
