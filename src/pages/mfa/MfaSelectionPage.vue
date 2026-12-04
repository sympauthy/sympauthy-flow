<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import { injectRequired, redirectOrPush } from '@/utils/VueUtils'
import { mfaApiKey } from '@/client/api/MfaApi'
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import MfaMethodSelectionCard from '@/components/mfa/MfaMethodSelectionCard.vue'
import type { MfaMethodResource } from '@/client/model/MfaFlowResource'
import { isFocusLost, isReachedFromAnotherPage } from '@/utils/FocusUtils'
import { isStringNotEmpty } from '@/utils/StringUtils'

type MfaKind = 'enrollment' | 'challenge'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const mfaApi = injectRequired(mfaApiKey)

// Whether this page selects a method to enroll or an enrolled method to challenge is set by the route meta.
const mfaKind = route.meta.mfaKind as MfaKind

const fetchErrorMessage = ref<string | undefined>(undefined)
const methods = ref<MfaMethodResource[] | undefined>(undefined)
const skipRedirectUrl = ref<string | undefined>(undefined)
const cancelUrl = ref<string>()

const methodCard = ref<InstanceType<typeof MfaMethodSelectionCard>>()

// An enrollment the person may skip is worded as an offer. One without a skip is required, and
// offers none, whatever the server does today.
const messagesKey = computed(() =>
  mfaKind === 'enrollment' && isStringNotEmpty(skipRedirectUrl.value)
    ? 'pages.mfa.optional_enrollment'
    : `pages.mfa.${mfaKind}`
)

onMounted(async () => {
  const response =
    mfaKind === 'enrollment'
      ? await mfaApi.fetchEnrollmentSelection()
      : await mfaApi.fetchChallengeSelection()
  if (response instanceof SuccessApiResponse) {
    if (response.content.redirect_url !== undefined) {
      await redirectOrPush(router, response.content.redirect_url)
    } else {
      methods.value = response.content.methods
      skipRedirectUrl.value = response.content.skip_redirect_url
      cancelUrl.value = response.content.cancel_url

      // The title the person acts under, rather than the loading card's, unless the person put the
      // focus elsewhere meanwhile.
      await nextTick()
      if (isReachedFromAnotherPage() && isFocusLost()) {
        methodCard.value?.focusTitle()
      }
    }
  } else {
    fetchErrorMessage.value = getErrorMessage(response)
  }
})
</script>

<template>
  <base-page :cancel-url="cancelUrl">
    <div class="flex justify-center w-full">
      <mfa-method-selection-card
        v-if="methods"
        ref="methodCard"
        :description="t(`${messagesKey}.description`)"
        :methods="methods"
        :mfa-kind="mfaKind"
        :skip-redirect-url="skipRedirectUrl"
        :title="t(`${messagesKey}.title`)"
      />
      <title-content-card v-else :loading="!fetchErrorMessage" :error="fetchErrorMessage">
        <template v-slot:title>{{ t(`pages.mfa.${mfaKind}.title`) }}</template>
      </title-content-card>
    </div>
  </base-page>
</template>

<style scoped></style>
