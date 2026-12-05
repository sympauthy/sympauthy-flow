import {
  computed,
  getCurrentInstance,
  inject,
  type InjectionKey,
  onMounted,
  onUnmounted,
  type Ref,
  ref
} from 'vue'
import type { RouteLocationPathRaw, Router } from 'vue-router'
import { markLeft } from '@/utils/HistoryUtils'

export function injectRequired<T>(key: InjectionKey<T> | string): T {
  const injected = inject(key)
  if (injected === undefined) {
    throw new Error('Failed to inject required dependencies.')
  }
  return injected
}

/** The app's BASE_URL, without its trailing slash. */
function appBase(): string {
  return import.meta.env.BASE_URL?.replace(/\/+$/, '') ?? ''
}

export function makeRouteFromRedirectUri(redirectUri: string): RouteLocationPathRaw {
  const redirectUrl = new URL(redirectUri)
  // Strip the BASE_URL prefix from the pathname so Vue Router doesn't prepend it again.
  // e.g. with BASE_URL=/flow, "/flow/admin/callback" becomes "/admin/callback".
  const base = appBase()
  let path = redirectUrl.pathname
  if (base && path.startsWith(base)) {
    path = path.slice(base.length) || '/'
  }

  const route: RouteLocationPathRaw = {
    path
  }
  if (redirectUrl.searchParams.size > 0) {
    route.query = {}
    for (const [key, value] of redirectUrl.searchParams) {
      route.query[key] = value
    }
  }
  return route
}

/**
 * Return whether [redirectUri] is a page of this app, under its BASE_URL, which the router shows,
 * rather than a URL the browser loads: another site, or the same origin outside the base (e.g.
 * /admin/callback when the base is /flow), where the router would prepend the base.
 */
function isAppUri(redirectUri: string): boolean {
  return redirectUri.startsWith(document.location.origin + appBase())
}

/**
 * Redirect the end-user either:
 * - via router.push if the URI is under the app's BASE_URL (same SPA),
 * - via a full page redirect otherwise (external URL or same origin but outside BASE_URL).
 *
 * Return whether the browser is loading another page: a push has already been made by then.
 */
export async function redirectOrPush(router: Router, redirectUri: string): Promise<boolean> {
  if (isAppUri(redirectUri)) {
    await router.push(makeRouteFromRedirectUri(redirectUri))
    return false
  } else {
    document.location = redirectUri
    return true
  }
}

/**
 * Send the end-user to [redirectUri] as redirectOrPush does, the page it leads to taking the place of
 * the one on screen in the browser's history rather than adding an entry after it.
 *
 * It is shown even when it is the page on screen: the session stands on its step.
 *
 * Return whether the browser is loading another page.
 */
export async function redirectOrReplace(router: Router, redirectUri: string): Promise<boolean> {
  if (isAppUri(redirectUri)) {
    await router.replace({ ...makeRouteFromRedirectUri(redirectUri), force: true })
    return false
  } else {
    document.location.replace(redirectUri)
    return true
  }
}

/**
 * Move on to [redirectUri], answered by a request the page sent: the page's step is one the session
 * has left, which the browser's Back no longer shows.
 *
 * Return whether the browser is loading another page.
 */
export async function moveOnFrom(router: Router, redirectUri: string): Promise<boolean> {
  markLeft(router.currentRoute.value.fullPath)
  return redirectOrPush(router, redirectUri)
}

/**
 * Run [callback] when the browser shows the page again from its back-forward cache, as it was when
 * the person left it for another document: what was on its way then is not anymore.
 */
export function onRestoredFromCache(callback: () => void) {
  // Outside a component, as in a test of a composable, there is no page to restore.
  if (getCurrentInstance() === null) {
    return
  }
  const listener = (event: PageTransitionEvent) => {
    if (event.persisted) {
      callback()
    }
  }
  onMounted(() => window.addEventListener('pageshow', listener))
  onUnmounted(() => window.removeEventListener('pageshow', listener))
}

/**
 * Return whether a click on a link follows it in place: a link opened in another tab or window is
 * a full page load, which the app does not take over.
 */
export function isClickInPlace(event: MouseEvent): boolean {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey
}

/**
 * Return the attributes of a link to [href], which while [disabled] has none: it can then be
 * followed neither in place nor in another tab, and is announced as unavailable.
 */
export function linkAttributes(
  href: string | undefined,
  disabled: boolean
): Record<string, string> {
  if (disabled || href === undefined) {
    return { role: 'link', 'aria-disabled': 'true' }
  }
  return { href }
}

/**
 * Follow a submission that may complete the session, such as a sign-in or a code being checked.
 * Moving on from it leaves the page's step, as moveOnFrom does.
 *
 * `busy` is true while the submission is on its way, and stays true once its answer moves the
 * person on, until the page is left: another page can take seconds to load, and a control pressed
 * meanwhile would act on a session that has just completed. Only a failure ends it, or a move
 * within the app that is over, which may leave this page on screen for another step, or the page
 * shown again from the browser's back-forward cache.
 */
export function useSubmission(router: Router, isSubmitting: Ref<boolean>) {
  const movingOn = ref(false)
  const busy = computed(() => isSubmitting.value || movingOn.value)
  onRestoredFromCache(() => {
    movingOn.value = false
  })

  async function moveOn(redirectUri: string) {
    movingOn.value = true
    let loadingAnotherPage = false
    try {
      loadingAnotherPage = await moveOnFrom(router, redirectUri)
    } finally {
      movingOn.value = loadingAnotherPage
    }
  }

  return { busy, moveOn }
}
