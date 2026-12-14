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
import type { PasskeyCreationOptionsResource } from '@/client/model/PasskeyOptionsResource'
import { isReachedFromAnotherPage } from '@/utils/FocusUtils'
import { useStepLoad } from '@/utils/StepUtils'
import { createPasskey, usePasskeyPrompt } from '@/utils/PasskeyUtils'

const { t } = useI18n()
const passkeyApi = injectRequired(passkeyApiKey)

const card = ref<InstanceType<typeof TitleContentCard>>()

// Set once the enrollment is loaded, which a redirect never is.
const options = ref<PasskeyCreationOptionsResource>()

const {
  submitButton: passkeyButton,
  busy,
  failure,
  errorMessage,
  press
} = usePasskeyPrompt((credential) => passkeyApi.register(credential))

const {
  isLoading,
  errorMessage: fetchErrorMessage,
  cancelUrl,
  back
} = useStepLoad(
  () => passkeyApi.fetchEnrollment(),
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

// The prompt opens on a press only, never as the page loads: Safari creates a passkey from a tap.
async function onCreate() {
  if (options.value === undefined) {
    return
  }
  const creationOptions = options.value
  await press(() => createPasskey(creationOptions))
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
            @click="onCreate"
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
