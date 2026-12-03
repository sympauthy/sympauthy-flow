<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import { injectRequired, useSubmission } from '@/utils/VueUtils'
import { claimsValidationApiKey } from '@/client/api/ClaimsValidationApi'
import {
  computed,
  type ComponentPublicInstance,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  watch
} from 'vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import { useI18n } from 'vue-i18n'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import ValidationCodeField from '@/components/validationcode/ValidationCodeInputField.vue'
import {
  getDurationToWaitBeforeResend,
  type ValidationCodeResource
} from '@/client/model/ValidationCodeResource'
import { type SubmissionContext, useForm } from 'vee-validate'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { object, string } from 'yup'
import { SaAlert, SaButton, SaSpinner } from '@sympauthy/design'
import { useRoute, useRouter } from 'vue-router'
import type { ClaimsValidationFlowResource } from '@/client/model/ClaimsValidationFlowResource.ts'
import { getStateQueryParam, makeUnknownErrorRoute } from '@/router'
import { Temporal } from '@js-temporal/polyfill'
import { formatToCountdown } from '@/utils/DurationUtils.ts'

// The boxes the page draws, whatever length the deployment sets for its codes.
const codeLength = 6

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const claimsValidationApi = injectRequired(claimsValidationApiKey)

const isLoading = ref(false)
const isResending = ref(false)
// Set once a resend went through, so that the resend line says a new code was sent.
const isResent = ref(false)
// Set by a resend that went through alone, so that a screen reader is not told of one that did not.
const announcesResent = ref(false)

// The medium in the page's address words the page, the card shown while the step loads included.
const media = route.query.media?.toString()
const mediaKey = media === 'email' || media === 'sms' ? media : 'other'

const validationCode = ref<ValidationCodeResource | undefined>(undefined)
const durationToWaitBeforeResend = ref<Temporal.Duration | undefined>(undefined)
const cancelUrl = ref<string>()
let refreshInterval: number | undefined = undefined

const codeField = ref<InstanceType<typeof ValidationCodeField>>()
const verifyButton = ref<ComponentPublicInstance>()
const resendButton = ref<ComponentPublicInstance>()
// "Verify" cannot hold the focus while it reads "Verifying...": a person who pressed it gets it back.
let verifyHadFocus = false
let refocusVerify = false

const fetchErrorMessage = ref<string | undefined>(undefined)
const submitErrorMessage = ref<string | undefined>(undefined)

const validationSchema = object({
  code: string().required(t('pages.validate_claims.incomplete', { count: codeLength }))
})

const { handleSubmit, defineField, isSubmitting, resetForm } = useForm({
  validationSchema: validationSchema
})
const { busy, moveOn } = useSubmission(router, isSubmitting)
defineField('code', {
  validateOnBlur: false,
  validateOnChange: false,
  validateOnInput: false,
  validateOnModelUpdate: false
})

// Until its countdown ends; a new code with no resend date can be asked for again at once, and the
// line still says it was sent.
const showsResent = computed(
  () =>
    isResent.value &&
    (durationToWaitBeforeResend.value !== undefined ||
      validationCode.value?.resend_date === undefined)
)

const resendLineKeypath = computed(() => {
  if (showsResent.value) {
    return durationToWaitBeforeResend.value
      ? 'pages.validate_claims.resend.sent_waiting'
      : 'pages.validate_claims.resend.sent_action'
  }
  if (durationToWaitBeforeResend.value) {
    return 'pages.validate_claims.resend.waiting'
  }
  return mediaKey === 'email'
    ? 'pages.validate_claims.resend.action_spam'
    : 'pages.validate_claims.resend.action'
})

/**
 * Whether the focus has left every element but [element], which a disabled button may keep.
 */
const isFocusLost = (element?: HTMLElement) => {
  const activeElement = document.activeElement
  return activeElement === null || activeElement === document.body || activeElement === element
}

const updateDurationToWaitBeforeResend = () => {
  durationToWaitBeforeResend.value = getDurationToWaitBeforeResend(validationCode.value)

  // Start interval if duration is not undefined and interval is not already running
  if (durationToWaitBeforeResend.value !== undefined && refreshInterval === undefined) {
    refreshInterval = window.setInterval(() => {
      updateDurationToWaitBeforeResend()
      if (durationToWaitBeforeResend.value === undefined && refreshInterval !== undefined) {
        clearInterval(refreshInterval)
        refreshInterval = undefined
      }
    }, 1000)
  }
}

const fetchValidationFlowResult = async (media: string) => {
  if (isLoading.value) {
    return
  }
  isLoading.value = true

  const response = await claimsValidationApi.fetchValidationFlowResult(media)
  if (response instanceof SuccessApiResponse) {
    cancelUrl.value = response.content.cancel_url
    await handleValidationFlowResult(response)
  } else {
    fetchErrorMessage.value = getErrorMessage(response)
  }

  isLoading.value = false
}

const handleValidationFlowResult = async (
  response: SuccessApiResponse<ClaimsValidationFlowResource>,
  ctx?: SubmissionContext
) => {
  if (response.content.redirect_url !== undefined) {
    await moveOn(response.content.redirect_url)
  } else {
    validationCode.value = response.content.code
    updateDurationToWaitBeforeResend()
    ctx?.resetForm()
  }
}

const onResend = async () => {
  if (validationCode.value === undefined) {
    return
  }
  // A code being checked, or one that moved the person on, would be replaced by the new one.
  if (isResending.value || busy.value) {
    return
  }
  isResending.value = true
  announcesResent.value = false
  submitErrorMessage.value = undefined

  let resent = false
  try {
    const response = await claimsValidationApi.resendValidationCode({
      media: validationCode.value.media
    })
    if (response instanceof SuccessApiResponse) {
      // A resend the server did not make changes nothing: the boxes keep what was typed.
      if (response.content.resent && response.content.code !== undefined) {
        validationCode.value = response.content.code
        isResent.value = true
        announcesResent.value = true
        updateDurationToWaitBeforeResend()
        resetForm()
        resent = true
      }
    } else {
      submitErrorMessage.value = getErrorMessage(response)
    }
  } finally {
    isResending.value = false
  }

  // The button pressed is gone after a new code: the focus goes to where the new code is typed. A
  // person who put the focus elsewhere meanwhile keeps it there.
  await nextTick()
  if (!isFocusLost()) {
    return
  }
  if (resent) {
    codeField.value?.focusFirst()
  } else {
    ;(resendButton.value?.$el as HTMLElement | undefined)?.focus()
  }
}

const submit = handleSubmit(
  async (values, ctx) => {
    if (validationCode.value === undefined) {
      console.error(
        'Cannot submit validation code: validationCode is undefined. The server may have returned a redirect_url that was not handled.'
      )
      submitErrorMessage.value = t('common.unreachable_state')
      refocusVerify = verifyHadFocus
      return
    }
    submitErrorMessage.value = undefined

    const response = await claimsValidationApi.validateClaim({
      media: validationCode.value.media,
      code: values['code']
    })
    if (response instanceof SuccessApiResponse) {
      await handleValidationFlowResult(response, ctx)
    } else if (response.errorCode === 'flow.claim_validation.invalid_code') {
      ctx.setFieldError('code', getErrorMessage(response))
      // Backspace in the last box corrects the code from its end.
      codeField.value?.focusLast()
    } else {
      // A refusal that is no box's moves no focus, but the one "Verify" lost while it was checked.
      submitErrorMessage.value = getErrorMessage(response)
      refocusVerify = verifyHadFocus
    }
  },
  () => {
    codeField.value?.focusFirstEmpty()
  }
)

const onSubmit = (event: Event) => {
  // Read before "Verify" is disabled, which takes the focus from it.
  const verifyButtonElement = verifyButton.value?.$el as HTMLElement | undefined
  verifyHadFocus =
    verifyButtonElement !== undefined && document.activeElement === verifyButtonElement
  return submit(event)
}

// Once "Verify" can be pressed again, unless the person put the focus elsewhere meanwhile.
watch(busy, async (isBusy) => {
  if (isBusy || !refocusVerify) {
    return
  }
  refocusVerify = false
  await nextTick()
  const verifyButtonElement = verifyButton.value?.$el as HTMLElement | undefined
  if (isFocusLost(verifyButtonElement)) {
    verifyButtonElement?.focus()
  }
})

onMounted(async () => {
  if (media === undefined) {
    await router.replace(makeUnknownErrorRoute(getStateQueryParam(route)))
    return
  }

  await fetchValidationFlowResult(media)
})

onUnmounted(() => {
  if (refreshInterval !== undefined) {
    clearInterval(refreshInterval)
  }
})
</script>

<template>
  <!-- A resend cannot complete the session: leaving stays available meanwhile. -->
  <base-page :cancel-disabled="busy" :cancel-url="cancelUrl">
    <div class="flex justify-center w-full">
      <title-content-card size="default" :loading="isLoading" :error="fetchErrorMessage">
        <template v-slot:title>
          {{ t(`pages.validate_claims.title.${mediaKey}`) }}
        </template>

        <template v-slot:default>
          <sa-alert v-if="submitErrorMessage">
            {{ submitErrorMessage }}
          </sa-alert>

          <!-- Neither where the code went nor its length: the step publishes neither. -->
          <p v-if="mediaKey !== 'other'">
            {{ t(`pages.validate_claims.description.${mediaKey}`) }}
          </p>

          <form class="flex flex-col gap-4" @submit="onSubmit">
            <validation-code-field
              ref="codeField"
              autofocus
              :code-length="codeLength"
              name="code"
              :readonly="busy"
            />

            <!-- Not while a resend is in flight: a resend that went through clears the boxes. -->
            <sa-button
              ref="verifyButton"
              :disabled="isResending"
              :submitting="busy"
              size="large"
              type="submit"
            >
              <template v-slot:default>
                {{ t('pages.validate_claims.submit') }}
              </template>
              <template v-slot:submitting>
                {{ t('pages.validate_claims.submitting') }}
              </template>
            </sa-button>
          </form>

          <div class="flow-small">
            <!-- Announced once as it appears; the countdown after it is not, as it counts. -->
            <span class="sr-only" role="status">
              {{ announcesResent && showsResent ? t('pages.validate_claims.resend.sent') : '' }}
            </span>

            <p v-if="isResending" class="flex items-center justify-center gap-1.5">
              <sa-spinner class="text-primary" size="sm" />
              {{ t('pages.validate_claims.resend.resending') }}
            </p>
            <!-- Each line is one sentence, so that a language can put the resend where it reads. -->
            <i18n-t
              v-else
              :keypath="resendLineKeypath"
              class="flex flex-wrap items-center justify-center gap-x-1"
              tag="p"
            >
              <template v-slot:sent>
                <!-- Read once, by the status above. -->
                <span aria-hidden="true">{{ t('pages.validate_claims.resend.sent') }}</span>
              </template>
              <template v-slot:time>
                <span class="text-gray-500 tabular-nums">
                  {{ durationToWaitBeforeResend && formatToCountdown(durationToWaitBeforeResend) }}
                </span>
              </template>
              <template v-slot:action>
                <!-- A button, not a link: a resend changes the screen, it does not navigate. -->
                <sa-button
                  ref="resendButton"
                  :disabled="busy"
                  type="button"
                  variant="text"
                  @click="onResend"
                >
                  {{ t('pages.validate_claims.resend.button') }}
                </sa-button>
              </template>
            </i18n-t>
          </div>
        </template>
      </title-content-card>
    </div>
  </base-page>
</template>

<style scoped></style>
