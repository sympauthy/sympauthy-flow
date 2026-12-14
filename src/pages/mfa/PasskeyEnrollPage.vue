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
import { createPasskey, usePasskeyStep } from '@/utils/PasskeyUtils'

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
  () => passkeyApi.fetchEnrollment(),
  createPasskey,
  (credential) => passkeyApi.register(credential)
)

// What the browser failed with that is no failure of the page: the person tries again.
const warning = computed(() => {
  switch (failure.value) {
    case 'closed':
      return t('pages.passkey_enroll.closed')
    case 'already_registered':
      return t('pages.passkey_enroll.already_registered')
    default:
      return undefined
  }
})

const label = computed(() => {
  switch (failure.value) {
    case undefined:
      return t('pages.passkey_enroll.submit')
    case 'already_registered':
      return t('pages.passkey_enroll.another_device')
    default:
      return t('pages.passkey_enroll.retry')
  }
})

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
          {{ t('pages.passkey_enroll.title') }}
        </template>

        <template v-if="options" v-slot:default>
          <!-- In place of the text, which comes back as the button is pressed again. -->
          <sa-alert v-if="warning" color="warning">
            {{ warning }}
          </sa-alert>
          <sa-alert v-else-if="errorMessage">
            {{ errorMessage }}
          </sa-alert>
          <p v-else>
            {{ t('pages.passkey_enroll.description') }}
          </p>

          <i18n-t keypath="pages.passkey_enroll.account" tag="p" class="flow-small text-gray-500">
            <template v-slot:account>
              <strong class="font-semibold text-gray-900">{{ options.user.name }}</strong>
            </template>
          </i18n-t>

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
              {{ t('pages.passkey_enroll.waiting') }}
            </template>
          </sa-button>
        </template>
      </title-content-card>
    </div>
  </base-page>
</template>

<style scoped></style>
