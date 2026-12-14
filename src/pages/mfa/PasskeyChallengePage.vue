<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import PasskeyIcon from '@/components/mfa/PasskeyIcon.vue'
import { injectRequired } from '@/utils/VueUtils'
import { passkeyApiKey } from '@/client/api/PasskeyApi'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { SaAlert, SaButton } from '@sympauthy/design'
import { isReachedFromAnotherPage } from '@/utils/FocusUtils'
import { getPasskey, usePasskeyStep } from '@/utils/PasskeyUtils'

const { t } = useI18n()
const passkeyApi = injectRequired(passkeyApiKey)

const card = ref<InstanceType<typeof TitleContentCard>>()

const {
  options,
  isLoading,
  fetchErrorMessage,
  cancelUrl,
  back,
  submitButton: passkeyButton,
  busy,
  failure,
  errorMessage,
  start
} = usePasskeyStep(
  () => passkeyApi.fetchChallenge(),
  getPasskey,
  (credential) => passkeyApi.submitChallenge(credential)
)

// A closed prompt is no failure of the page: the person tries again when they are ready.
const label = computed(() =>
  failure.value === 'closed'
    ? t('pages.passkey_challenge.retry')
    : t('pages.passkey_challenge.submit')
)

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
            @click="start"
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
