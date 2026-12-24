<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import ConsentScopeList from '@/components/consent/ConsentScopeList.vue'
import { ShieldCheckIcon } from '@heroicons/vue/20/solid'
import { SaAlert, SaButton } from '@sympauthy/design'
import { injectRequired, moveOnFrom, onRestoredFromCache } from '@/utils/VueUtils'
import { consentApiKey, SCOPES_CHANGED_ERROR_CODE } from '@/client/api/ConsentApi'
import { nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import { useSessionContext } from '@/stores/SessionContextStore'
import { isReachedFromAnotherPage, useSubmitButtonFocus } from '@/utils/FocusUtils'
import { useStepLoad } from '@/utils/StepUtils'
import { storeToRefs } from 'pinia'

const { t } = useI18n()
const router = useRouter()
const consentApi = injectRequired(consentApiKey)

const card = ref<InstanceType<typeof TitleContentCard>>()

// The scopes the page shows, which an acceptance sends back as they are.
const scopes = ref<string[]>([])
const { clientName } = storeToRefs(useSessionContext())

const submitErrorMessage = ref<string | undefined>(undefined)
const isAccepting = ref(false)
const isCancelling = ref(false)
// Both hand the browser to another document: the page shown again from the back-forward cache sends
// nothing.
onRestoredFromCache(() => {
  isAccepting.value = false
  isCancelling.value = false
})

// "Yes, allow" cannot hold the focus while it reads "Allowing...": a person who pressed it gets it back.
const { submitButton: acceptButton, wrapSubmit, giveFocusBack } = useSubmitButtonFocus(isAccepting)

// The step answers a redirect once accepted, or where the authorization asks for no consent.
const {
  isLoading,
  errorMessage: fetchErrorMessage,
  cancelUrl,
  back,
  reload
} = useStepLoad(
  () => consentApi.fetchConsent(),
  (step) => {
    scopes.value = step.scopes ?? []
  },
  { busy: () => isAccepting.value || isCancelling.value }
)

// On the title rather than on an answer, so that an Enter pressed on the page before never accepts.
onMounted(() => {
  if (isReachedFromAnotherPage()) {
    card.value?.focusTitle()
  }
})

const onAccept = wrapSubmit(async () => {
  submitErrorMessage.value = undefined
  isAccepting.value = true

  const response = await consentApi.accept(scopes.value)
  if (response instanceof SuccessApiResponse) {
    await moveOnFrom(router, response.content.redirect_url)
    return
  }

  submitErrorMessage.value = getErrorMessage(response)
  if (response.errorCode === SCOPES_CHANGED_ERROR_CODE) {
    // The step asks about a scope the page did not show: the person reads the new list before
    // accepting it, the list shown staying until it answers.
    if (await reload()) {
      return
    }
    isAccepting.value = false
    // On the title, so that an Enter pressed again never accepts a list the person has not read.
    await nextTick()
    card.value?.focusTitle()
  } else {
    giveFocusBack()
    isAccepting.value = false
  }
})

// The server ends the session and redirects the browser itself, so the link is always followed as a
// full navigation: redirectOrPush would hand it to the router when the API shares the app's base URL.
const onCancel = () => {
  if (cancelUrl.value === undefined) return
  isCancelling.value = true
  document.location.assign(cancelUrl.value)
}
</script>

<template>
  <base-page :back="back">
    <div class="flex justify-center w-full">
      <title-content-card ref="card" size="default" :loading="isLoading" :error="fetchErrorMessage">
        <template v-slot:title>
          {{ t('pages.consent.title') }}
        </template>

        <template v-slot:default>
          <sa-alert v-if="submitErrorMessage">
            {{ submitErrorMessage }}
          </sa-alert>

          <div
            class="flex items-start gap-3 rounded-md bg-primary-subtle p-3 text-on-primary-subtle"
          >
            <ShieldCheckIcon class="mt-0.5 size-5 shrink-0" />
            <i18n-t v-if="clientName" keypath="pages.consent.request" tag="p">
              <template v-slot:client>
                <strong class="font-semibold">{{ clientName }}</strong>
              </template>
            </i18n-t>
            <p v-else>{{ t('pages.consent.request_no_client') }}</p>
          </div>

          <consent-scope-list :scopes="scopes" />

          <!-- What "No, cancel" does, drawn with it. -->
          <p v-if="cancelUrl" class="flow-small text-gray-700">
            {{
              clientName
                ? t('pages.consent.decline_notice', { client: clientName })
                : t('pages.consent.decline_notice_no_client')
            }}
          </p>

          <sa-button
            ref="acceptButton"
            :disabled="isCancelling"
            :submitting="isAccepting"
            size="large"
            type="button"
            @click="onAccept"
          >
            <template v-slot:default>
              {{ t('pages.consent.accept') }}
            </template>
            <template v-slot:submitting>
              {{ t('pages.consent.accepting') }}
            </template>
          </sa-button>

          <sa-button
            v-if="cancelUrl"
            variant="outline"
            :disabled="isAccepting"
            :submitting="isCancelling"
            size="large"
            type="button"
            @click="onCancel"
          >
            <template v-slot:default>
              {{ t('pages.consent.cancel') }}
            </template>
            <template v-slot:submitting>
              {{ t('pages.consent.cancelling') }}
            </template>
          </sa-button>
        </template>
      </title-content-card>
    </div>
  </base-page>
</template>

<style scoped></style>
