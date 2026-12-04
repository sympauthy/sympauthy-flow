<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import { injectRequired } from '@/utils/VueUtils'
import { totpApiKey } from '@/client/api/TotpApi'
import { useI18n } from 'vue-i18n'
import { SaAlert, SaButton } from '@sympauthy/design'
import ValidationCodeField from '@/components/validationcode/ValidationCodeInputField.vue'
import { TOTP_CODE_LENGTH, useTotpCodeForm } from '@/utils/TotpUtils'

const { t } = useI18n()
const totpApi = injectRequired(totpApiKey)

const {
  codeField,
  submitButton: verifyButton,
  busy,
  submitErrorMessage,
  onSubmit
} = useTotpCodeForm((code) => totpApi.submitChallenge(code), 'flow.mfa.totp.challenge.invalid_code')
</script>

<template>
  <base-page>
    <div class="flex justify-center w-full">
      <title-content-card size="default">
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
            <!-- The page asks for one thing, and opens on it. -->
            <validation-code-field
              ref="codeField"
              autofocus
              :code-length="TOTP_CODE_LENGTH"
              name="code"
              :readonly="busy"
            />

            <sa-button ref="verifyButton" :submitting="busy" size="large" type="submit">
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
