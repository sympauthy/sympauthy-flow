<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import CommonNumberedStep from '@/components/CommonNumberedStep.vue'
import { injectRequired, redirectOrPush } from '@/utils/VueUtils'
import { totpApiKey } from '@/client/api/TotpApi'
import { nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import { SaAlert, SaButton, SaDisclosure } from '@sympauthy/design'
import ValidationCodeField from '@/components/validationcode/ValidationCodeInputField.vue'
import TotpKey from '@/components/mfa/TotpKey.vue'
import TotpQrCode from '@/components/mfa/TotpQrCode.vue'
import { isReachedFromAnotherPage } from '@/utils/FocusUtils'
import { TOTP_CODE_LENGTH, usePrimaryInputTouch, useTotpCodeForm } from '@/utils/TotpUtils'

const { t } = useI18n()
const router = useRouter()
const totpApi = injectRequired(totpApiKey)

const isLoading = ref(true)
const fetchErrorMessage = ref<string | undefined>(undefined)
// Set once the enrollment is loaded, which a redirect never is.
const enrollData = ref<{ uri: string; secret: string; cancel_url?: string }>()

const card = ref<InstanceType<typeof TitleContentCard>>()
const totpKey = ref<InstanceType<typeof TotpKey>>()
const openLink = ref<HTMLElement>()
const qrCodeDisclosure = ref<HTMLElement>()

// A phone, which cannot scan a QR code on its own screen, opens its authenticator app instead.
const touch = usePrimaryInputTouch()

const {
  codeField,
  submitButton: confirmButton,
  busy,
  submitErrorMessage,
  onSubmit
} = useTotpCodeForm((code) => totpApi.confirmEnrollment(code), 'flow.mfa.totp.enroll.invalid_code')

// Read before the layout changes: one that removes the control holding the focus hands it to
// "Copy", which both layouts keep. The key and the code typed stay as they are.
watch(touch, async () => {
  const activeElement = document.activeElement
  // A ref is null once its element is removed, and undefined before it is ever drawn.
  const removesFocus = [openLink.value, qrCodeDisclosure.value].some(
    (element) => element?.contains(activeElement) === true
  )
  if (removesFocus) {
    await nextTick()
    totpKey.value?.focusCopy()
  }
})

onMounted(async () => {
  // No box takes the focus: on a phone it would open the keyboard over step 1, which comes first.
  if (isReachedFromAnotherPage()) {
    card.value?.focusTitle()
  }

  // Loaded once: the server keeps a session's key across loads, so another load buys nothing.
  const response = await totpApi.fetchEnrollmentData()
  if (response instanceof SuccessApiResponse) {
    const { redirect_url, uri, secret, cancel_url } = response.content
    if (redirect_url !== undefined) {
      // The session stands on another step: the page draws nothing of the enrollment, and stays
      // loading until the person is there.
      await redirectOrPush(router, redirect_url)
      return
    }
    // The schema has the secret present wherever the redirect is absent.
    enrollData.value = { uri: uri!, secret: secret!, cancel_url }
  } else {
    fetchErrorMessage.value = getErrorMessage(response)
  }
  isLoading.value = false
})
</script>

<template>
  <base-page :cancel-disabled="busy" :cancel-url="enrollData?.cancel_url">
    <div class="flex justify-center w-full">
      <title-content-card ref="card" size="default" :loading="isLoading" :error="fetchErrorMessage">
        <template v-slot:title>
          {{ t('pages.totp_enroll.title') }}
        </template>

        <template v-slot:default>
          <sa-alert v-if="submitErrorMessage">
            {{ submitErrorMessage }}
          </sa-alert>

          <form v-if="enrollData" class="flex flex-col gap-6" @submit="onSubmit">
            <ol class="flex flex-col gap-6" role="list">
              <!-- The key and "Copy" keep their place in both layouts, and so the focus on "Copy". -->
              <common-numbered-step
                :number="1"
                :title="
                  touch ? t('pages.totp_enroll.add.title') : t('pages.totp_enroll.scan.title')
                "
              >
                <!-- What a device with no app for the link does with it is the browser's. -->
                <a
                  v-if="touch"
                  ref="openLink"
                  :href="enrollData.uri"
                  class="sa-control sa-button-focus flex w-full items-center justify-center border-primary bg-transparent text-base font-semibold text-primary transition-colors hover:bg-primary-subtle"
                >
                  {{ t('pages.totp_enroll.add.open') }}
                </a>
                <template v-else>
                  <p class="flow-small text-gray-500">
                    {{ t('pages.totp_enroll.scan.apps', { count: TOTP_CODE_LENGTH }) }}
                  </p>
                  <totp-qr-code :uri="enrollData.uri" />
                </template>

                <p class="flow-small">
                  {{ touch ? t('pages.totp_enroll.add.key') : t('pages.totp_enroll.scan.key') }}
                </p>
                <totp-key ref="totpKey" :secret="enrollData.secret" />

                <!-- Drawn again, and so closed, each time the phone's layout is. -->
                <div v-if="touch" ref="qrCodeDisclosure">
                  <sa-disclosure :label="t('pages.totp_enroll.add.qr_code')">
                    <totp-qr-code class="pt-2" :uri="enrollData.uri" />
                  </sa-disclosure>
                </div>
              </common-numbered-step>

              <common-numbered-step
                :number="2"
                :title="t('pages.totp_enroll.code', { count: TOTP_CODE_LENGTH })"
              >
                <validation-code-field
                  ref="codeField"
                  :code-length="TOTP_CODE_LENGTH"
                  name="code"
                  :readonly="busy"
                />
              </common-numbered-step>
            </ol>

            <sa-button ref="confirmButton" :submitting="busy" size="large" type="submit">
              <template v-slot:default>
                {{ t('pages.totp_enroll.submit') }}
              </template>
              <template v-slot:submitting>
                {{ t('pages.totp_enroll.submitting') }}
              </template>
            </sa-button>
          </form>
        </template>
      </title-content-card>
    </div>
  </base-page>
</template>

<style scoped></style>
