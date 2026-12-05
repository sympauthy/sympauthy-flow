<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import ValidationCodeField from '@/components/validationcode/ValidationCodeInputField.vue'
import { type ComponentPublicInstance, computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useForm } from 'vee-validate'
import { object, string } from 'yup'
import { SaAlert, SaButton } from '@sympauthy/design'
import { injectRequired, redirectOrPush, useSubmission } from '@/utils/VueUtils'
import { isFocusLost } from '@/utils/FocusUtils'
import { resetPasswordApiKey } from '@/client/api/ResetPasswordApi'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import type { CollectableClaimResource } from '@/client/model/CollectableClaimResource'
import { useResetPassword } from '@/stores/ResetPasswordStore'
import { getStateQueryParam } from '@/router'
import { formatToHumanReadable } from '@/utils/DurationUtils'
import { useCountdownTo } from '@/utils/CountdownUtils'
import { or } from '@/utils/StringUtils'
import { defaultValidationCodeLength } from '@/client/model/ValidationCodeResource'
import { i18n } from '@/i18n'
import { unlessGoingBack, useBack } from '@/utils/BackUtils'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const resetPasswordApi = injectRequired(resetPasswordApiKey)
const resetPassword = useResetPassword()

const isResending = ref(false)

const login = ref<string>()
const identifierClaims = ref<Array<CollectableClaimResource>>()
const cancelUrl = ref<string>()
const backUrl = ref<string>()
const resendDate = ref<string>()
// The boxes the page draws, as many as the deployment's codes have digits.
const codeLength = ref(defaultValidationCodeLength)
const durationToWaitBeforeResend = useCountdownTo(resendDate)
// Set once the person has left the page, so that a response arriving later moves nobody on.
let unmounted = false

const codeField = ref<InstanceType<typeof ValidationCodeField>>()
const resendButton = ref<ComponentPublicInstance>()

const fetchErrorMessage = ref<string>()
const submitErrorMessage = ref<string>()

const isLoaded = computed(() => login.value !== undefined && identifierClaims.value !== undefined)

const loginLabel = computed(() =>
  or(
    i18n,
    (identifierClaims.value ?? []).map((claim) => claim.name)
  )
)

const validationSchema = object({
  code: string().required(() =>
    t('components.validation_code_input_field.incomplete', { count: codeLength.value })
  )
})

const { handleSubmit, defineField, isSubmitting, resetForm } = useForm({
  validationSchema: validationSchema
})
const { busy, moveOn } = useSubmission(router, isSubmitting)
const back = useBack({
  backUrl,
  busy: () =>
    (!isLoaded.value && fetchErrorMessage.value === undefined) || busy.value || isResending.value,
  loadFailed: () => fetchErrorMessage.value !== undefined,
  // The identifier page is filled with the identifier this page names, however the person goes back.
  onGoBack: () => {
    resetPassword.login = login.value
  }
})
defineField('code', {
  validateOnBlur: false,
  validateOnChange: false,
  validateOnInput: false,
  validateOnModelUpdate: false
})

const onResend = async () => {
  if (isResending.value || back.goingBack) {
    return
  }
  isResending.value = true
  submitErrorMessage.value = undefined

  let resent = false
  try {
    const response = await resetPasswordApi.resendCode()
    if (response instanceof SuccessApiResponse) {
      // A resend the server did not make still says when one can be asked for: the page counts down
      // to it again, and the boxes keep what was typed.
      resendDate.value = response.content.resend_date
      if (response.content.resent) {
        resetForm()
        resent = true
      }
    } else {
      submitErrorMessage.value = getErrorMessage(response)
    }
  } finally {
    isResending.value = false
  }

  // The focus goes to where the code is typed: its first box after a new code, the first box left
  // to fill when the countdown took the button's place. A person who put the focus elsewhere
  // meanwhile keeps it there.
  await nextTick()
  if (!isFocusLost()) {
    return
  }
  const resendButtonElement = resendButton.value?.$el as HTMLElement | undefined
  if (resent) {
    codeField.value?.focusFirst()
  } else if (resendButtonElement !== undefined) {
    resendButtonElement.focus()
  } else {
    codeField.value?.focusFirstEmpty()
  }
}

// A back where the step offers one, so that the reset waits for an identifier again. Without one,
// the server is not told, and the reset still waits for its code.
const onUseDifferentLogin = async () => {
  if (back.offered) {
    back.press()
    return
  }
  resetPassword.login = login.value
  await router.push({ name: 'ResetPassword', query: { state: getStateQueryParam(route) } })
}

const submit = handleSubmit(async (values, ctx) => {
  submitErrorMessage.value = undefined

  const response = await resetPasswordApi.validateCode(values['code'])
  if (response instanceof SuccessApiResponse) {
    await moveOn(response.content.redirect_url)
  } else if (response.errorCode === 'flow.password.reset.invalid_code') {
    ctx.setFieldError('code', getErrorMessage(response))
  } else {
    submitErrorMessage.value = getErrorMessage(response)
  }
})
const onSubmit = unlessGoingBack(back, submit)

onMounted(async () => {
  // The identifier claims word the page, as on the first page, however this page was opened.
  const [validation, configuration] = await Promise.all([
    resetPasswordApi.fetchValidation(),
    resetPasswordApi.fetchResetPassword()
  ])
  if (unmounted) {
    return
  }
  for (const response of [validation, configuration]) {
    if (!(response instanceof SuccessApiResponse)) {
      fetchErrorMessage.value = getErrorMessage(response)
      return
    }
    // The step does not apply, before a code was asked for or once it was accepted.
    if (response.content.redirect_url !== undefined) {
      await redirectOrPush(router, response.content.redirect_url)
      return
    }
  }
  if (validation instanceof SuccessApiResponse && configuration instanceof SuccessApiResponse) {
    login.value = validation.content.login
    resendDate.value = validation.content.resend_date
    codeLength.value = validation.content.code_length ?? defaultValidationCodeLength
    cancelUrl.value = validation.content.cancel_url
    backUrl.value = validation.content.back_url
    identifierClaims.value = configuration.content.identifier_claims
  }
})

onUnmounted(() => {
  unmounted = true
})
</script>

<template>
  <!-- A resend cannot complete the session: leaving stays available meanwhile. -->
  <base-page :back="back" :cancel-disabled="busy" :cancel-url="cancelUrl">
    <div class="flex w-full justify-center">
      <title-content-card :loading="!isLoaded" :error="fetchErrorMessage">
        <template v-slot:title>
          {{ t('pages.reset_password.validate.title') }}
        </template>

        <template v-slot:default>
          <sa-alert v-if="submitErrorMessage">
            {{ submitErrorMessage }}
          </sa-alert>

          <!-- The same sentence whoever the identifier belongs to: it says nothing of which accounts exist. -->
          <i18n-t keypath="pages.reset_password.validate.description" tag="p">
            <template v-slot:login>
              <strong>{{ login }}</strong>
            </template>
            <template v-slot:identifier>{{ loginLabel }}</template>
            <template v-slot:count>{{ codeLength }}</template>
          </i18n-t>

          <form class="flex flex-col gap-4" @submit="onSubmit">
            <validation-code-field
              ref="codeField"
              autofocus
              :code-length="codeLength"
              name="code"
              :readonly="back.goingBack"
            />

            <!-- Not while a resend is in flight: a resend that went through clears the boxes. -->
            <sa-button
              :disabled="isResending || back.goingBack"
              :submitting="busy"
              size="large"
              type="submit"
            >
              <template v-slot:default>
                {{ t('pages.reset_password.validate.submit') }}
              </template>
              <template v-slot:submitting>
                {{ t('pages.reset_password.validate.submitting') }}
              </template>
            </sa-button>
          </form>

          <div class="flow-small flex flex-col items-center">
            <div class="flex items-center justify-center gap-3">
              <p>{{ t('pages.reset_password.validate.resend.description') }}</p>
              <p v-if="durationToWaitBeforeResend" class="text-gray-500">
                {{
                  t('pages.reset_password.validate.resend.waiting', [
                    formatToHumanReadable(durationToWaitBeforeResend)
                  ])
                }}
              </p>
              <sa-button
                v-else
                ref="resendButton"
                :disabled="busy || back.goingBack"
                :submitting="isResending"
                type="button"
                variant="text"
                @click="onResend"
              >
                <template v-slot:default>
                  {{ t('pages.reset_password.validate.resend.action') }}
                </template>
                <template v-slot:submitting>
                  {{ t('pages.reset_password.validate.resend.resending') }}
                </template>
              </sa-button>
            </div>

            <!-- A back where the step offers one: unavailable whenever Back is. -->
            <sa-button
              :disabled="back.offered ? back.disabled || back.goingBack : busy"
              type="button"
              variant="text"
              @click="onUseDifferentLogin"
            >
              {{ t('pages.reset_password.validate.different_login', [loginLabel]) }}
            </sa-button>
          </div>
        </template>
      </title-content-card>
    </div>
  </base-page>
</template>
