<script setup lang="ts">
import SignInCard from '@/components/signin/SignInCard.vue'
import BasePage from '@/components/BasePage.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { injectRequired, isClickInPlace, linkAttributes, redirectOrPush } from '@/utils/VueUtils'
import { signInApiKey } from '@/client/api/SignInApi'
import type { SignInFlowResource } from '@/client/model/SignInFlowResource'
import { getStateQueryParam, makeApiErrorRoute } from '@/router'
import { useStepLoad } from '@/utils/StepUtils'
import { useBack } from '@/utils/BackUtils'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const signInApi = injectRequired(signInApiKey)

const signIn = ref<SignInFlowResource>()
// Whether a sign-in is on its way, or has moved the person on.
const isSigningIn = ref(false)

async function onSignUpClick(event: MouseEvent) {
  if (!isClickInPlace(event)) {
    return
  }
  event.preventDefault()
  // A sign-in in flight would still move the person on once it answers, away from the sign-up page.
  if (isSigningIn.value || back.goingBack || !signIn.value?.sign_up_redirect_url) {
    return
  }
  await redirectOrPush(router, signIn.value.sign_up_redirect_url)
}

// The sign-in step does not apply where it answers a redirect, as for a person already signed in.
// It offers a way back only for a re-authentication: none at the start of an authorization.
const { isLoading, backUrl } = useStepLoad(
  () => signInApi.fetchSignIn(),
  (step) => {
    signIn.value = step
  },
  async (response) => {
    await router.replace(makeApiErrorRoute(getStateQueryParam(route), response))
  }
)

const back = useBack({
  backUrl,
  busy: () => isLoading.value || isSigningIn.value,
  loadFailed: false
})
</script>

<template>
  <base-page :back="back" :cancel-disabled="isSigningIn" :cancel-url="signIn?.cancel_url">
    <div class="flex w-full flex-col items-center gap-6">
      <sign-in-card
        v-if="signIn"
        @busy="isSigningIn = $event"
        :going-back="back.goingBack"
        :password="signIn.password"
        :providers="signIn.providers ?? []"
        :reset-password-redirect-url="signIn.reset_password_redirect_url"
      />
      <title-content-card v-else loading>
        <template v-slot:title>{{ t('components.sign_in_card.title') }}</template>
      </title-content-card>

      <i18n-t
        v-if="signIn?.sign_up_redirect_url"
        keypath="components.sign_in_card.no_account"
        tag="p"
        class="text-center"
      >
        <a
          v-bind="linkAttributes(signIn.sign_up_redirect_url, isSigningIn || back.goingBack)"
          class="sa-link"
          @click="onSignUpClick"
        >
          {{ t('components.sign_in_card.sign_up_action') }}
        </a>
      </i18n-t>
    </div>
  </base-page>
</template>
