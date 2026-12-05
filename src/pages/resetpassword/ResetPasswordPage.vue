<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import CommonInput from '@/components/CommonInputField.vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useForm } from 'vee-validate'
import { object } from 'yup'
import { SaAlert, SaButton } from '@sympauthy/design'
import { injectRequired, moveOnFrom } from '@/utils/VueUtils'
import { resetPasswordApiKey } from '@/client/api/ResetPasswordApi'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import type { CollectableClaimResource } from '@/client/model/CollectableClaimResource'
import { useResetPassword } from '@/stores/ResetPasswordStore'
import { getStateQueryParam } from '@/router'
import { or } from '@/utils/StringUtils'
import { notBlankString } from '@/utils/ValidationUtils'
import { useStepLoad } from '@/utils/StepUtils'
import { i18n } from '@/i18n'
import { useBack } from '@/utils/BackUtils'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const resetPasswordApi = injectRequired(resetPasswordApiKey)
const resetPassword = useResetPassword()

const identifierClaims = ref<Array<CollectableClaimResource>>()
const submitErrorMessage = ref<string>()

const loginLabel = computed(() =>
  or(
    i18n,
    (identifierClaims.value ?? []).map((claim) => claim.name)
  )
)

const validationSchema = computed(() =>
  object({
    login: notBlankString(loginLabel.value)
  })
)

const { handleSubmit, isSubmitting } = useForm({
  validationSchema: validationSchema,
  // What the person typed on sign-in, or on this page before the code page, still editable.
  initialValues: { login: resetPassword.login }
})

const signInRoute = computed(() => ({
  name: 'SignIn',
  query: { state: getStateQueryParam(route) }
}))

const onSubmit = handleSubmit(async (values: any) => {
  submitErrorMessage.value = undefined
  // Kept so that coming back to this page, with Back or from the code page, shows it again.
  resetPassword.login = values.login

  // Whatever is typed leads to the code page, which says nothing about whether an account holds it.
  const response = await resetPasswordApi.requestCode(values.login)
  if (response instanceof SuccessApiResponse) {
    await moveOnFrom(router, response.content.redirect_url)
  } else {
    submitErrorMessage.value = getErrorMessage(response)
  }
})

// The step answers a redirect once the person is signed in.
// Opened from sign-in it offers no way back; reached by going back from the code page, it does.
const {
  isLoading,
  errorMessage: fetchErrorMessage,
  cancelUrl,
  backUrl
} = useStepLoad(
  () => resetPasswordApi.fetchResetPassword(),
  (step) => {
    identifierClaims.value = step.identifier_claims
  }
)

const back = useBack({
  backUrl,
  busy: () => isLoading.value || isSubmitting.value,
  loadFailed: () => fetchErrorMessage.value !== undefined
})
</script>

<template>
  <!-- Asking for a code cannot complete the session: leaving stays available meanwhile. -->
  <base-page :back="back" :cancel-url="cancelUrl">
    <div class="flex w-full flex-col items-center gap-6">
      <title-content-card :loading="isLoading" :error="fetchErrorMessage">
        <template v-slot:title>
          {{ t('pages.reset_password.request.title') }}
        </template>

        <template v-slot:default>
          <sa-alert v-if="submitErrorMessage">
            {{ submitErrorMessage }}
          </sa-alert>

          <p>
            {{ t('pages.reset_password.request.description', [loginLabel]) }}
          </p>

          <form class="flex flex-col gap-4" @submit="onSubmit">
            <common-input
              :disabled="isSubmitting || back.goingBack"
              :label="loginLabel"
              autocomplete="username"
              name="login"
              type="text"
            />

            <sa-button
              :disabled="back.goingBack"
              :submitting="isSubmitting"
              size="large"
              type="submit"
            >
              <template v-slot:default>
                {{ t('pages.reset_password.request.submit') }}
              </template>
              <template v-slot:submitting>
                {{ t('pages.reset_password.request.submitting') }}
              </template>
            </sa-button>
          </form>
        </template>
      </title-content-card>

      <!-- Not beside Back, which leads to sign-in too, and withdraws the reset on the way. -->
      <i18n-t
        v-if="identifierClaims && !back.offered"
        keypath="pages.reset_password.request.remembered"
        tag="p"
        class="text-center"
      >
        <router-link :to="signInRoute" class="sa-link">
          {{ t('pages.reset_password.request.back_to_sign_in') }}
        </router-link>
      </i18n-t>
    </div>
  </base-page>
</template>
