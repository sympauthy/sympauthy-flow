import type { Router, RouterHistory } from 'vue-router'

// What the history tells of a move of the browser's Back or Forward, which vue-router does not export.
type NavigationInformation = Parameters<Parameters<RouterHistory['listen']>[0]>[2]

/**
 * What the page on screen tells the browser's Back and Forward.
 */
export interface PageHistory {
  /** Whether the page's step could not be loaded: the browser's Back and Forward then work as today. */
  loadFailed(): boolean
  /** Whether a request of the page is on its way, its step load and a back included. */
  busy(): boolean
  /** Whether the page draws Back. */
  offersBack(): boolean
  /**
   * Send the page's back, for the browser's Back, which has already moved the history to another
   * entry: [restore] moves it back to the page's own, should the back fail.
   */
  goBack(restore: () => void): void
}

// The page on screen, while it is drawn.
let currentPage: PageHistory | undefined

// The pages of the steps the session has left within this page load, by pageKey. Held in memory: an
// entry of an earlier page load is shown by a load of its own, which the flow does not take over.
const leftPages = new Set<string>()

/**
 * Return what names a page among the entries of the history: its path and its query, but for the
 * state, which every page of a session carries.
 */
export function pageKey(location: string): string {
  const url = new URL(location, 'https://flow.invalid')
  const query = [...url.searchParams.entries()]
    .filter(([key]) => key !== 'state')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `${url.pathname}?${new URLSearchParams(query).toString()}`
}

/**
 * Record that the session has left the step of the page at [location]: the person went on from it
 * by a request to the server, or a back left it behind. The browser's Back and Forward no longer
 * show it, until the session stands on its step again.
 */
export function markLeft(location: string) {
  leftPages.add(pageKey(location))
}

/**
 * Make [page] the one the browser's Back and Forward ask, until the returned function is called.
 */
export function registerPage(page: PageHistory): () => void {
  currentPage = page
  return () => {
    if (currentPage === page) {
      currentPage = undefined
    }
  }
}

/**
 * Forget that the session left the step of each page the router arrives at: it stands on it again.
 */
export function followLeftPages(router: Router) {
  router.afterEach((to, _from, failure) => {
    if (!failure) {
      leftPages.delete(pageKey(to.fullPath))
    }
  })
}

/**
 * Decide what the browser's Back or Forward does, once it moved the history within this page load
 * to the entry at [to]: [forward] lets the router show it, and [hold] moves the history back to
 * the page's entry, showing nothing else.
 *
 * A jump of several entries from the browser's history list counts as one press.
 */
export function decidePop(
  page: PageHistory | undefined,
  to: string,
  info: NavigationInformation,
  forward: () => void,
  hold: () => void
) {
  if (page === undefined || info.delta === 0 || page.loadFailed()) {
    forward()
  } else if (page.busy()) {
    hold()
  } else if (info.delta < 0 && page.offersBack()) {
    // Whichever entry the browser moved to: the answer takes its place.
    page.goBack(hold)
  } else if (leftPages.has(pageKey(to))) {
    hold()
  } else {
    forward()
  }
}

/**
 * Put the browser's Back and Forward through decidePop before the router hears of them. The router
 * listens to [history] once it is installed, so this is called before.
 */
export function gateHistory(history: RouterHistory): RouterHistory {
  const listen = history.listen.bind(history)
  history.listen = (callback) =>
    listen((to, from, info) => {
      // NavigationType is not exported.
      if ((info.type as string) !== 'pop') {
        callback(to, from, info)
        return
      }
      decidePop(
        currentPage,
        to,
        info,
        () => callback(to, from, info),
        // Not heard by the router, which still shows the page.
        () => history.go(-info.delta, false)
      )
    })
  return history
}

/** Forget every page, for a test standing for a new page load. */
export function resetHistoryForTest() {
  currentPage = undefined
  leftPages.clear()
}
