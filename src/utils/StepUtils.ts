import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { type ErrorApiResponse, getErrorMessage } from '@/client/ErrorApiResponse'
import type { FlowStepResource } from '@/client/model/FlowStepResource'
import { redirectOrPush } from '@/utils/VueUtils'

/**
 * Load the step of a page with [fetchStep] as the page opens.
 *
 * Where the step answers a `redirect_url`, the session stands on another step: the person is sent
 * there, and the page stays loading until they are. Otherwise the step goes to [onLoaded], as the
 * page stops loading, so that a focus it moves after `nextTick` finds the step drawn. A failed load
 * goes to [onError] where the page passes one, and is otherwise in `errorMessage`. Nothing is done
 * once the page is left, so that a step answering later moves nobody on.
 *
 * `cancelUrl` is the link leaving the flow the step answers, and `backUrl` where it goes back.
 */
export function useStepLoad<T extends FlowStepResource>(
  fetchStep: () => Promise<SuccessApiResponse<T> | ErrorApiResponse>,
  onLoaded: (step: T) => void | Promise<void>,
  onError?: (response: ErrorApiResponse) => void | Promise<void>
) {
  const router = useRouter()

  const isLoading = ref(true)
  const errorMessage = ref<string>()
  const cancelUrl = ref<string>()
  const backUrl = ref<string>()

  let unmounted = false
  onUnmounted(() => {
    unmounted = true
  })

  onMounted(async () => {
    const response = await fetchStep()
    if (unmounted) {
      return
    }
    if (response instanceof SuccessApiResponse) {
      if (response.content.redirect_url !== undefined) {
        await redirectOrPush(router, response.content.redirect_url)
        return
      }
      cancelUrl.value = response.content.cancel_url
      backUrl.value = response.content.back_url
      isLoading.value = false
      await onLoaded(response.content)
    } else if (onError !== undefined) {
      await onError(response)
    } else {
      errorMessage.value = getErrorMessage(response)
    }
  })

  return { isLoading, errorMessage, cancelUrl, backUrl }
}
