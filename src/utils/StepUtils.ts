import { type MaybeRefOrGetter, onMounted, onUnmounted, ref, toValue } from 'vue'
import { type Router, useRouter } from 'vue-router'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { type ErrorApiResponse, getErrorMessage } from '@/client/ErrorApiResponse'
import type { FlowStepResource } from '@/client/model/FlowStepResource'
import { redirectOrReplace } from '@/utils/VueUtils'
import { useBack } from '@/utils/BackUtils'

export interface StepLoadOptions {
  /** Takes a failed load in place of `errorMessage`. */
  onError?: (response: ErrorApiResponse) => void | Promise<void>
  /** Whether another request of the page is on its way, during which Back is drawn disabled. */
  busy?: MaybeRefOrGetter<boolean>
}

/**
 * Send the person to the step the session stands on, where [step] answers a `redirect_url`, in the
 * page's place in the browser's history: the page applies to no step, and the browser's Back would
 * only send the person on again.
 *
 * Return whether the step answered one, the page then staying loading until the person is sent.
 */
export async function followStepRedirect(router: Router, step: FlowStepResource): Promise<boolean> {
  if (step.redirect_url === undefined) {
    return false
  }
  await redirectOrReplace(router, step.redirect_url)
  return true
}

/**
 * Load the step of a page with [fetchStep] as the page opens, and give the page its way back.
 *
 * Where the step answers a `redirect_url`, the session stands on another step: the person is sent
 * there, in the page's place in the browser's history, and the page stays loading until they are.
 * Otherwise the step goes to [onLoaded], as the page stops loading, so that a focus it moves after
 * `nextTick` finds the step drawn. A failed load goes to the `onError` of [options] where the page
 * passes one, and is otherwise in `errorMessage`. Nothing is done once the page is left, so that a
 * step answering later moves nobody on.
 *
 * `cancelUrl` is the link leaving the flow the step answers, and `back` the page's way back, from
 * the `back_url` it answers. `reload` loads the step again the same way, the page keeping what it
 * draws until the step answers, and returns whether the person is sent elsewhere or the page was
 * left meanwhile.
 */
export function useStepLoad<T extends FlowStepResource>(
  fetchStep: () => Promise<SuccessApiResponse<T> | ErrorApiResponse>,
  onLoaded: (step: T) => void | Promise<void>,
  options: StepLoadOptions = {}
) {
  const router = useRouter()

  const isLoading = ref(true)
  const errorMessage = ref<string>()
  const cancelUrl = ref<string>()
  const backUrl = ref<string>()

  const back = useBack({
    backUrl,
    busy: () => isLoading.value || toValue(options.busy) === true,
    loadFailed: () => errorMessage.value !== undefined
  })

  let unmounted = false
  onUnmounted(() => {
    unmounted = true
  })

  async function load(): Promise<boolean> {
    const response = await fetchStep()
    if (unmounted) {
      return true
    }
    if (response instanceof SuccessApiResponse) {
      if (await followStepRedirect(router, response.content)) {
        return true
      }
      cancelUrl.value = response.content.cancel_url
      backUrl.value = response.content.back_url
      isLoading.value = false
      await onLoaded(response.content)
    } else if (options.onError !== undefined) {
      await options.onError(response)
    } else {
      errorMessage.value = getErrorMessage(response)
    }
    return false
  }

  onMounted(async () => {
    await load()
  })

  return { isLoading, errorMessage, cancelUrl, back, reload: load }
}
