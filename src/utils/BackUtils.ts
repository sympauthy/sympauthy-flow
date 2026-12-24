import {
  computed,
  type InjectionKey,
  type MaybeRefOrGetter,
  onMounted,
  onUnmounted,
  reactive,
  ref,
  toValue,
  watch
} from 'vue'
import { useRouter } from 'vue-router'
import { backApiKey } from '@/client/api/BackApi'
import { getErrorMessage, makeErrorApiResponse } from '@/client/ErrorApiResponse'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { markLeft, registerPage } from '@/utils/HistoryUtils'
import { injectRequired, onRestoredFromCache, redirectOrReplace } from '@/utils/VueUtils'

/**
 * The way back of a page, which its card draws as Back where its step offers one.
 */
export interface Back {
  /** Whether the page draws Back: its step carries a `back_url`. */
  readonly offered: boolean
  /** Whether a back is on its way, or has moved the person on: nothing in the card can be used. */
  readonly goingBack: boolean
  /** Whether another request of the page is on its way: Back is drawn disabled. */
  readonly disabled: boolean
  /** Why the last back failed, shown at the top of the card. */
  readonly errorMessage: string | undefined
  /** Send the back, as Back, or an action of the page whose meaning includes going back, does. */
  press(): void
  /** Record that the person is leaving the flow, which no back may race. */
  leave(): void
}

export interface BackOptions {
  /** The `back_url` the page's step carries, once it is loaded. */
  backUrl: MaybeRefOrGetter<string | null | undefined>
  /** Whether another request of the page is on its way, its step load included. */
  busy: MaybeRefOrGetter<boolean>
  /** Whether the page's step could not be loaded. */
  loadFailed: MaybeRefOrGetter<boolean>
  /** Run as a back is sent, whatever sent it. */
  onGoBack?: () => void
}

/** The way back of the page, provided by BasePage to the card that draws it. */
export const backKey: InjectionKey<Back> = Symbol('Back')

/**
 * Give the page its way back, and have the browser's Back and Forward ask it while it is drawn.
 *
 * A back posts the step's `back_url`, and the page the server answers with takes the place of the
 * one on screen in the browser's history, so that the browser's Back from it never returns to a
 * page the back undid. A back that fails stays on the page, and shows why in its card.
 */
export function useBack(options: BackOptions): Back {
  const router = useRouter()
  const backApi = injectRequired(backApiKey)

  const goingBack = ref(false)
  const leaving = ref(false)
  const errorMessage = ref<string>()

  // The schema lets an absent one through as null.
  const backUrl = computed(() => toValue(options.backUrl) ?? undefined)
  const offered = computed(() => backUrl.value !== undefined)
  const disabled = computed(() => toValue(options.busy) || leaving.value)

  // Another action of the page puts the failure of a back away, as it does its own.
  watch(disabled, (isDisabled) => {
    if (isDisabled) {
      errorMessage.value = undefined
    }
  })

  let unmounted = false

  /**
   * Send the back. [restore] moves the history back to the page's own entry, for a back the
   * browser's Back sent, should it not be sent or fail.
   */
  async function goBack(restore?: () => void) {
    const url = backUrl.value
    if (url === undefined || goingBack.value || disabled.value) {
      restore?.()
      return
    }
    options.onGoBack?.()
    goingBack.value = true
    errorMessage.value = undefined

    let loadingAnotherPage = false
    try {
      const response = await backApi.goBack(url)
      if (unmounted) {
        return
      }
      if (response instanceof SuccessApiResponse) {
        // Left behind: the browser's Forward does not show it again.
        markLeft(router.currentRoute.value.fullPath)
        loadingAnotherPage = await redirectOrReplace(router, response.content.redirect_url)
      } else {
        errorMessage.value = getErrorMessage(response)
        restore?.()
      }
    } catch (error) {
      // Whatever throws rather than answers as an error fails as any other, rather than leaving the
      // history elsewhere.
      console.error('Failed to go back.', error)
      if (!unmounted) {
        errorMessage.value = getErrorMessage(makeErrorApiResponse('api.unknown'))
        restore?.()
      }
    } finally {
      goingBack.value = loadingAnotherPage
    }
  }

  // Left for another document, the page is shown again as it was: nothing is on its way anymore.
  onRestoredFromCache(() => {
    goingBack.value = false
    leaving.value = false
  })

  let unregister: (() => void) | undefined
  onMounted(() => {
    unregister = registerPage({
      loadFailed: () => toValue(options.loadFailed),
      busy: () => goingBack.value || disabled.value,
      offersBack: () => offered.value,
      goBack: (restore) => void goBack(restore)
    })
  })
  onUnmounted(() => {
    unmounted = true
    unregister?.()
  })

  return reactive({
    offered,
    goingBack,
    disabled,
    errorMessage,
    press: () => void goBack(),
    leave: () => {
      leaving.value = true
    }
  })
}
