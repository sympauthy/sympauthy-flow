<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import { injectRequired } from '@/utils/VueUtils'
import { mfaApiKey } from '@/client/api/MfaApi'
import { computed, nextTick, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import MfaMethodSelectionCard from '@/components/mfa/MfaMethodSelectionCard.vue'
import type { MfaMethodResource } from '@/client/model/MfaFlowResource'
import { isFocusLost, isReachedFromAnotherPage } from '@/utils/FocusUtils'
import { isStringNotEmpty } from '@/utils/StringUtils'
import { useStepLoad } from '@/utils/StepUtils'
import { useBack } from '@/utils/BackUtils'

type MfaKind = 'enrollment' | 'challenge'

const { t } = useI18n()
const route = useRoute()
const mfaApi = injectRequired(mfaApiKey)

// Whether this page selects a method to enroll or an enrolled method to challenge is set by the route meta.
const mfaKind = route.meta.mfaKind as MfaKind

const methods = ref<MfaMethodResource[] | undefined>(undefined)
const skipRedirectUrl = ref<string | undefined>(undefined)

const methodCard = ref<InstanceType<typeof MfaMethodSelectionCard>>()
const isSkipping = ref(false)

// An enrollment the person may skip is worded as an offer. One without a skip is required, and
// offers none, whatever the server does today.
const messagesKey = computed(() =>
  mfaKind === 'enrollment' && isStringNotEmpty(skipRedirectUrl.value)
    ? 'pages.mfa.optional_enrollment'
    : `pages.mfa.${mfaKind}`
)

const {
  isLoading,
  errorMessage: fetchErrorMessage,
  cancelUrl,
  backUrl
} = useStepLoad(
  () =>
    mfaKind === 'enrollment' ? mfaApi.fetchEnrollmentSelection() : mfaApi.fetchChallengeSelection(),
  async (step) => {
    methods.value = step.methods
    skipRedirectUrl.value = step.skip_redirect_url

    // The title the person acts under, rather than the loading card's, unless the person put the
    // focus elsewhere meanwhile.
    await nextTick()
    if (isReachedFromAnotherPage() && isFocusLost()) {
      methodCard.value?.focusTitle()
    }
  }
)

const back = useBack({
  backUrl,
  busy: () => isLoading.value || isSkipping.value,
  loadFailed: () => fetchErrorMessage.value !== undefined
})
</script>

<template>
  <base-page :back="back" :cancel-url="cancelUrl">
    <div class="flex justify-center w-full">
      <mfa-method-selection-card
        v-if="methods"
        ref="methodCard"
        :description="t(`${messagesKey}.description`)"
        :going-back="back.goingBack"
        :methods="methods"
        :mfa-kind="mfaKind"
        :skip-redirect-url="skipRedirectUrl"
        :title="t(`${messagesKey}.title`)"
        @skipping="isSkipping = $event"
      />
      <title-content-card v-else :loading="!fetchErrorMessage" :error="fetchErrorMessage">
        <template v-slot:title>{{ t(`pages.mfa.${mfaKind}.title`) }}</template>
      </title-content-card>
    </div>
  </base-page>
</template>

<style scoped></style>
