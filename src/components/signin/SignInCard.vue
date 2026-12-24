<script lang="ts" setup>
import { SaAlert, SaButton, SaLink } from '@sympauthy/design'
import { useI18n } from 'vue-i18n'
import { signInApiKey } from '@/client/api/SignInApi'
import {
  injectRequired,
  isClickInPlace,
  onRestoredFromCache,
  redirectOrPush,
  useSubmission
} from '@/utils/VueUtils'
import { object, string } from 'yup'
import { useForm } from 'vee-validate'
import { computed, inject, ref, watch } from 'vue'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import { useRouter } from 'vue-router'
import CommonInput from '@/components/CommonInputField.vue'
import ProviderButton from '@/components/signin/ProviderButton.vue'
import { or } from '@/utils/StringUtils'
import { i18n } from '@/i18n'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import type { PasswordResource } from '@/client/model/PasswordResource'
import type { ProviderResource } from '@/client/model/ProviderResource'
import { useResetPassword } from '@/stores/ResetPasswordStore'
import { useSessionContext } from '@/stores/SessionContextStore'
import { storeToRefs } from 'pinia'
import type { PasskeyRequestOptionsResource } from '@/client/model/PasskeyOptionsResource'
import PasskeyIcon from '@/components/mfa/PasskeyIcon.vue'
import { getPasskey, usePasskeyPrompt, usePasskeySuggestions } from '@/utils/PasskeyUtils'
import { backKey } from '@/utils/BackUtils'

const props = defineProps<{
  providers: Array<ProviderResource>
  password?: PasswordResource
  /**
   * Options asking the browser for a passkey to sign in with, before anything is typed; the
   * schema lets an absent one through as null.
   */
  passkey?: PasskeyRequestOptionsResource | null
  resetPasswordRedirectUrl?: string
}>()

const emit = defineEmits<{
  // Whether a sign-in is on its way or has moved the person on, a provider's included, for the
  // controls the page draws outside the card.
  busy: [busy: boolean]
}>()

const signInApi = injectRequired(signInApiKey)
const { t } = useI18n()
const resetPassword = useResetPassword()
const { clientName } = storeToRefs(useSessionContext())

const submitError = ref<string>()

const router = useRouter()

const loginLabel = computed(() =>
  or(
    i18n,
    (props.password?.identifier_claims ?? []).map((claim) => claim.name)
  )
)

const validationSchema = object({
  login: string().required(t('form_errors.required')),
  password: string().required(t('form_errors.password_missing'))
})

const { handleSubmit, isSubmitting, values } = useForm({
  validationSchema: validationSchema
})
const { busy: isSigningIn, moveOn } = useSubmission(router, isSubmitting)
// Set once a provider is pressed: the browser loads the provider's page, which no other request of
// the page may race.
const isLeavingForProvider = ref(false)
onRestoredFromCache(() => {
  isLeavingForProvider.value = false
})

const {
  submitButton: passkeyButton,
  busy: isSigningInWithPasskey,
  errorMessage: passkeyError,
  press: pressPasskey,
  hand: handPasskey,
  clear: clearPasskeyError
} = usePasskeyPrompt((credential) => signInApi.signInWithPasskey(credential))

const busy = computed(
  () => isSigningIn.value || isSigningInWithPasskey.value || isLeavingForProvider.value
)
watch(busy, (value) => emit('busy', value))

// The page's way back, which BasePage provides.
const back = inject(backKey, undefined)

// Each failure is put away as the person tries a way in again, whichever.
function clearErrors() {
  submitError.value = undefined
  clearPasskeyError()
}

// The identifier field offers the passkeys too, while nothing else is on its way: a Back, or
// leaving the flow, included.
usePasskeySuggestions(
  () => (props.password ? props.passkey : undefined),
  () => !busy.value && back?.disabled !== true && back?.goingBack !== true,
  (credential) => {
    clearErrors()
    void handPasskey(credential)
  }
)

async function onPasskeyClick() {
  if (!props.passkey || busy.value) {
    return
  }
  const options = props.passkey
  clearErrors()
  await pressPasskey(() => getPasskey(options))
}

function onLeavingForProvider() {
  clearErrors()
  isLeavingForProvider.value = true
}

const onSubmit = handleSubmit(async (values: any) => {
  clearErrors()

  const result = await signInApi.signIn(values.login, values.password)
  if (result instanceof SuccessApiResponse) {
    await moveOn(result.content.redirect_url)
  } else {
    submitError.value = getErrorMessage(result)
  }
})

async function onForgottenPasswordClick(event: MouseEvent) {
  // A link opened in another tab or window is a full page load, which carries no identifier.
  if (!props.resetPasswordRedirectUrl || !isClickInPlace(event)) {
    return
  }
  event.preventDefault()
  // A sign-in in flight would still move the person on once it answers, away from the reset page.
  if (busy.value) {
    return
  }
  // Held by the app, never put in the address, so that the first reset page opens with it.
  resetPassword.login = values.login
  await redirectOrPush(router, props.resetPasswordRedirectUrl)
}
</script>

<template>
  <title-content-card>
    <template v-slot:title>
      {{ t('components.sign_in_card.title') }}
    </template>
    <template v-if="clientName" v-slot:subtitle>
      <i18n-t keypath="components.sign_in_card.client">
        <template v-slot:client>
          <strong class="font-semibold text-gray-900">{{ clientName }}</strong>
        </template>
      </i18n-t>
    </template>
    <template v-slot:default>
      <!-- Above the button it is about, rather than in the form it does not concern. -->
      <sa-alert v-if="passkeyError">
        {{ passkeyError }}
      </sa-alert>

      <!-- First: the one way in with nothing typed. -->
      <sa-button
        v-if="passkey"
        ref="passkeyButton"
        :disabled="isSigningIn || isLeavingForProvider"
        :icon="PasskeyIcon"
        :label="t('components.sign_in_card.passkey')"
        :loading="isSigningInWithPasskey"
        size="large"
        type="button"
        variant="outline"
        @click="onPasskeyClick"
      >
        <template v-slot:loading>
          {{ t('components.sign_in_card.passkey_waiting') }}
        </template>
      </sa-button>

      <!-- A provider pressed while a sign-in is on its way would race it. -->
      <provider-button
        v-for="provider of providers"
        :key="provider.id"
        :disabled="busy"
        :provider="provider"
        @leaving="onLeavingForProvider"
      />

      <div
        v-if="(passkey || providers.length > 0) && password"
        class="flow-small flex items-center gap-3 text-gray-500"
      >
        <span class="h-px flex-1 bg-gray-200"></span>
        {{ t('components.sign_in_card.or') }}
        <span class="h-px flex-1 bg-gray-200"></span>
      </div>

      <form v-if="password" class="flex flex-col gap-4" @submit="onSubmit">
        <!-- With the form it is about, rather than above the providers it does not concern. -->
        <sa-alert v-if="submitError">
          {{ submitError }}
        </sa-alert>

        <common-input
          :disabled="busy"
          :label="loginLabel"
          :autocomplete="passkey ? 'username webauthn' : 'username'"
          name="login"
          type="text"
        />

        <common-input
          :disabled="busy"
          :label="t('common.password')"
          autocomplete="current-password"
          name="password"
          revealable
          type="password"
        />

        <sa-button
          :disabled="isSigningInWithPasskey || isLeavingForProvider"
          :loading="isSigningIn"
          size="large"
          type="submit"
        >
          <template v-slot:default>
            {{ t('common.continue') }}
          </template>
          <template v-slot:loading>
            {{ t('components.sign_in_card.signing_in') }}
          </template>
        </sa-button>
      </form>

      <div v-if="password && resetPasswordRedirectUrl" class="flex justify-center">
        <sa-link
          :label="t('components.sign_in_card.forgotten_password')"
          :link="{
            href: resetPasswordRedirectUrl,
            'aria-disabled': busy,
            onClick: onForgottenPasswordClick
          }"
        />
      </div>
    </template>
  </title-content-card>
</template>
