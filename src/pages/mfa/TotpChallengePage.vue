<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import { injectRequired, redirectOrPush } from '@/utils/VueUtils'
import { totpApiKey } from '@/client/api/TotpApi'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import { SaAlert, SaButton } from '@sympauthy/design'
import ValidationCodeField from '@/components/validationcode/ValidationCodeInputField.vue'
import { TOTP_CODE_LENGTH, useTotpCodeForm } from '@/utils/TotpUtils'

const { t } = useI18n()
const router = useRouter()
const totpApi = injectRequired(totpApiKey)

const isLoading = ref(true)
const fetchErrorMessage = ref<string | undefined>(undefined)

const {
  codeField,
  submitButton: verifyButton,
  busy,
  submitErrorMessage,
  onSubmit
} = useTotpCodeForm((code) => totpApi.submitChallenge(code), 'flow.mfa.totp.challenge.invalid_code')

// No code is asked for until the server says the session stands on the challenge: one typed off
// it would be checked by nothing.
onMounted(async () => {
  const response = await totpApi.fetchChallenge()
  if (response instanceof SuccessApiResponse) {
    if (response.content.redirect_url !== undefined) {
      // The page stays loading until the person is on the step the session stands on.
      await redirectOrPush(router, response.content.redirect_url)
      return
    }
  } else {
    fetchErrorMessage.value = getErrorMessage(response)
  }
  isLoading.value = false
})
</script>

<template>
  <base-page>
    <div class="flex justify-center w-full">
      <title-content-card size="default" :loading="isLoading" :error="fetchErrorMessage">
        <template v-slot:title>
          {{ t('pages.totp_challenge.title') }}
        </template>

        <template v-slot:default>
          <sa-alert v-if="submitErrorMessage">
            {{ submitErrorMessage }}
          </sa-alert>

          <!-- Not the account the code is for: the challenge does not publish it. -->
          <p>
            {{ t('pages.totp_challenge.description', { count: TOTP_CODE_LENGTH }) }}
          </p>

          <form class="flex flex-col gap-4" @submit="onSubmit">
            <!-- The page asks for one thing, and opens on it. -->
            <validation-code-field
              ref="codeField"
              autofocus
              :code-length="TOTP_CODE_LENGTH"
              name="code"
              :readonly="busy"
            />

            <sa-button ref="verifyButton" :submitting="busy" size="large" type="submit">
              <template v-slot:default>
                {{ t('pages.totp_challenge.submit') }}
              </template>
              <template v-slot:submitting>
                {{ t('pages.totp_challenge.submitting') }}
              </template>
            </sa-button>
          </form>
        </template>
      </title-content-card>
    </div>
  </base-page>
</template>

<style scoped></style>
