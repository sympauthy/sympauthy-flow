<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import PasskeyIcon from '@/components/mfa/PasskeyIcon.vue'
import { injectRequired } from '@/utils/VueUtils'
import { passkeyApiKey } from '@/client/api/PasskeyApi'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getErrorMessage, makeErrorApiResponse } from '@/client/ErrorApiResponse'
import { SaAlert, SaButton } from '@sympauthy/design'
import type { PasskeyRequestOptionsResource } from '@/client/model/PasskeyOptionsResource'
import { isReachedFromAnotherPage } from '@/utils/FocusUtils'
import { useStepLoad } from '@/utils/StepUtils'
import { getPasskey, usePasskeyPrompt } from '@/utils/PasskeyUtils'

const { t } = useI18n()
const passkeyApi = injectRequired(passkeyApiKey)

const card = ref<InstanceType<typeof TitleContentCard>>()

// Set once the challenge is loaded, which a redirect never is.
const options = ref<PasskeyRequestOptionsResource>()

const {
  submitButton: passkeyButton,
  busy,
  failure,
  errorMessage,
  press
} = usePasskeyPrompt((credential) => passkeyApi.submitChallenge(credential))

const {
  isLoading,
  errorMessage: fetchErrorMessage,
  cancelUrl,
  back
} = useStepLoad(
  () => passkeyApi.fetchChallenge(),
  ({ passkey }) => {
    // The schema lets it through as null.
    if (passkey) {
      options.value = passkey
    } else {
      fetchErrorMessage.value = getErrorMessage(makeErrorApiResponse('api.unknown'))
    }
  },
  { busy }
)

// A closed prompt is no failure of the page: the person tries again when they are ready.
const label = computed(() =>
  failure.value === 'closed'
    ? t('pages.passkey_challenge.retry')
    : t('pages.passkey_challenge.submit')
)

// The prompt opens on a press only: one opening by itself as the page arrives surprises.
async function onUse() {
  if (options.value === undefined) {
    return
  }
  const requestOptions = options.value
  await press(() => getPasskey(requestOptions))
}

onMounted(() => {
  if (isReachedFromAnotherPage()) {
    card.value?.focusTitle()
  }
})
</script>

<template>
  <base-page :back="back" :cancel-disabled="busy" :cancel-url="cancelUrl">
    <div class="flex justify-center w-full">
      <title-content-card ref="card" size="default" :loading="isLoading" :error="fetchErrorMessage">
        <template v-slot:title>
          {{ t('pages.passkey_challenge.title') }}
        </template>

        <template v-if="options" v-slot:default>
          <!-- In place of the text, which comes back as the button is pressed again. -->
          <sa-alert v-if="failure === 'closed'" color="warning">
            {{ t('pages.passkey_challenge.closed') }}
          </sa-alert>
          <sa-alert v-else-if="errorMessage">
            {{ errorMessage }}
          </sa-alert>
          <!-- Not the account the passkey is for: the challenge does not publish it. -->
          <p v-else>
            {{ t('pages.passkey_challenge.description') }}
          </p>

          <sa-button
            ref="passkeyButton"
            :icon="PasskeyIcon"
            :label="label"
            :loading="busy"
            size="large"
            type="button"
            @click="onUse"
          >
            <template v-slot:loading>
              {{ t('pages.passkey_challenge.waiting') }}
            </template>
          </sa-button>
        </template>
      </title-content-card>
    </div>
  </base-page>
</template>

<style scoped></style>
