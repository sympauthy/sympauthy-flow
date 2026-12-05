<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import { injectRequired } from '@/utils/VueUtils'
import { totpApiKey } from '@/client/api/TotpApi'
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { SaAlert, SaButton } from '@sympauthy/design'
import ValidationCodeField from '@/components/validationcode/ValidationCodeInputField.vue'
import { isReachedFromAnotherPage } from '@/utils/FocusUtils'
import { useStepLoad } from '@/utils/StepUtils'
import { unlessGoingBack, useBack } from '@/utils/BackUtils'
import { TOTP_CODE_LENGTH, useTotpCodeForm } from '@/utils/TotpUtils'

const { t } = useI18n()
const totpApi = injectRequired(totpApiKey)

const card = ref<InstanceType<typeof TitleContentCard>>()

const {
  codeField,
  submitButton: verifyButton,
  busy,
  submitErrorMessage,
  onSubmit: submit
} = useTotpCodeForm((code) => totpApi.submitChallenge(code), 'flow.mfa.totp.challenge.invalid_code')

// No code is asked for until the server says the session stands on the challenge: one typed off
// it would be checked by nothing.
const {
  isLoading,
  errorMessage: fetchErrorMessage,
  backUrl
} = useStepLoad(
  () => totpApi.fetchChallenge(),
  async () => {
    // The page asks for one thing, and opens on it, unless the person put the focus elsewhere
    // while it loaded.
    await nextTick()
    if (card.value?.isFocusOnTitleOrLost()) {
      codeField.value?.focusFirstEmpty()
    }
  }
)

const back = useBack({
  backUrl,
  busy: () => isLoading.value || busy.value,
  loadFailed: () => fetchErrorMessage.value !== undefined
})
// Nothing in the card can be used while a code is checked or a back is on its way.
const locked = computed(() => busy.value || back.goingBack)
const onSubmit = unlessGoingBack(back, submit)

onMounted(() => {
  if (isReachedFromAnotherPage()) {
    card.value?.focusTitle()
  }
})
</script>

<template>
  <base-page :back="back">
    <div class="flex justify-center w-full">
      <title-content-card ref="card" size="default" :loading="isLoading" :error="fetchErrorMessage">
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
            <validation-code-field
              ref="codeField"
              :code-length="TOTP_CODE_LENGTH"
              name="code"
              :readonly="locked"
            />

            <sa-button
              ref="verifyButton"
              :disabled="back.goingBack"
              :submitting="busy"
              size="large"
              type="submit"
            >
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
