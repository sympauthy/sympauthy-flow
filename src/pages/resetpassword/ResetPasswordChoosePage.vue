<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import CommonInput from '@/components/CommonInputField.vue'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useForm } from 'vee-validate'
import { object } from 'yup'
import { SaAlert, SaButton } from '@sympauthy/design'
import { injectRequired, useSubmission } from '@/utils/VueUtils'
import { resetPasswordApiKey } from '@/client/api/ResetPasswordApi'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import { notBlankString } from '@/utils/ValidationUtils'
import { useStepLoad } from '@/utils/StepUtils'
import { useBack } from '@/utils/BackUtils'

const { t } = useI18n()
const router = useRouter()
const resetPasswordApi = injectRequired(resetPasswordApiKey)

const login = ref<string>()
const submitErrorMessage = ref<string>()

const validationSchema = object({
  password: notBlankString(t('pages.reset_password.choose.label'))
})

const { handleSubmit, isSubmitting } = useForm({
  validationSchema: validationSchema
})
const { busy, moveOn } = useSubmission(router, isSubmitting)

const onSubmit = handleSubmit(async (values) => {
  submitErrorMessage.value = undefined

  // The reset takes effect when the authorization completes, so the server leads on to the next step.
  const response = await resetPasswordApi.choosePassword(values.password)
  if (response instanceof SuccessApiResponse) {
    await moveOn(response.content.redirect_url)
  } else {
    submitErrorMessage.value = getErrorMessage(response)
  }
})

// The step answers a redirect before the code was accepted, or once a password was chosen.
const {
  isLoading,
  errorMessage: fetchErrorMessage,
  cancelUrl,
  backUrl
} = useStepLoad(
  () => resetPasswordApi.fetchChoice(),
  (step) => {
    login.value = step.login
  }
)

const back = useBack({
  backUrl,
  busy: () => isLoading.value || busy.value,
  loadFailed: () => fetchErrorMessage.value !== undefined
})
</script>

<template>
  <base-page :back="back" :cancel-disabled="busy" :cancel-url="cancelUrl">
    <div class="flex w-full justify-center">
      <title-content-card :loading="isLoading" :error="fetchErrorMessage">
        <template v-slot:title>
          {{ t('pages.reset_password.choose.title') }}
        </template>

        <template v-slot:default>
          <sa-alert v-if="submitErrorMessage">
            {{ submitErrorMessage }}
          </sa-alert>

          <p>
            {{ t('pages.reset_password.choose.description') }}
          </p>

          <form class="flex flex-col gap-4" @submit="onSubmit">
            <!-- Offered to a password manager, so that the password it saves is filed under the account. -->
            <input :value="login" autocomplete="username" hidden type="text" />

            <common-input
              :disabled="busy || back.goingBack"
              :label="t('pages.reset_password.choose.label')"
              autocomplete="new-password"
              name="password"
              revealable
              type="password"
            />

            <sa-button :disabled="back.goingBack" :submitting="busy" size="large" type="submit">
              <template v-slot:default>
                {{ t('common.continue') }}
              </template>
              <template v-slot:submitting>
                {{ t('pages.reset_password.choose.submitting') }}
              </template>
            </sa-button>
          </form>
        </template>
      </title-content-card>
    </div>
  </base-page>
</template>
