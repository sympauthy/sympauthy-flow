<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import { injectRequired, moveOnFrom, onRestoredFromCache } from '@/utils/VueUtils'
import { mfaApiKey } from '@/client/api/MfaApi'
import { computed, nextTick, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import MfaMethodSelectionCard from '@/components/mfa/MfaMethodSelectionCard.vue'
import type { MfaMethodResource } from '@/client/model/MfaFlowResource'
import { isFocusLost, isReachedFromAnotherPage } from '@/utils/FocusUtils'
import { isStringNotEmpty } from '@/utils/StringUtils'
import { useStepLoad } from '@/utils/StepUtils'

type MfaKind = 'enrollment' | 'challenge'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const mfaApi = injectRequired(mfaApiKey)

// Whether this page selects a method to enroll or an enrolled method to challenge is set by the route meta.
const mfaKind = route.meta.mfaKind as MfaKind

const methods = ref<MfaMethodResource[] | undefined>(undefined)
const skipRedirectUrl = ref<string | undefined>(undefined)

const methodCard = ref<InstanceType<typeof MfaMethodSelectionCard>>()
// Set once a skip is pressed: it loads another page, and stays set until then.
const isSkipping = ref(false)
onRestoredFromCache(() => {
  isSkipping.value = false
})

// An enrollment the person may skip is worded as an offer. One without a skip is required, and
// offers none, whatever the server does today.
const messagesKey = computed(() =>
  mfaKind === 'enrollment' && isStringNotEmpty(skipRedirectUrl.value)
    ? 'pages.mfa.optional_enrollment'
    : `pages.mfa.${mfaKind}`
)

const {
  errorMessage: fetchErrorMessage,
  cancelUrl,
  back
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
  },
  { busy: isSkipping }
)

// The skip the card asks for, which loads the step after it.
async function onSkip() {
  if (skipRedirectUrl.value === undefined || isSkipping.value) {
    return
  }
  isSkipping.value = true
  let loadingAnotherPage = false
  try {
    loadingAnotherPage = await moveOnFrom(router, skipRedirectUrl.value)
  } finally {
    isSkipping.value = loadingAnotherPage
  }
}
</script>

<template>
  <base-page :back="back" :cancel-url="cancelUrl">
    <div class="flex justify-center w-full">
      <mfa-method-selection-card
        v-if="methods"
        ref="methodCard"
        :description="t(`${messagesKey}.description`)"
        :methods="methods"
        :mfa-kind="mfaKind"
        :skip-redirect-url="skipRedirectUrl"
        :skipping="isSkipping"
        :title="t(`${messagesKey}.title`)"
        @skip="onSkip"
      />
      <title-content-card v-else :loading="!fetchErrorMessage" :error="fetchErrorMessage">
        <template v-slot:title>{{ t(`pages.mfa.${mfaKind}.title`) }}</template>
      </title-content-card>
    </div>
  </base-page>
</template>

<style scoped></style>
