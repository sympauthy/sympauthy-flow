<script lang="ts" setup>
import { useI18n } from 'vue-i18n'
import { computed, onMounted, ref } from 'vue'
import { object, type Schema } from 'yup'
import {
  injectRequired,
  isClickInPlace,
  linkAttributes,
  redirectOrPush,
  useSubmission
} from '@/utils/VueUtils'
import { signUpApiKey } from '@/client/api/SignUpApi'
import ClaimsInputGroup from '@/components/claim/group/ClaimsInputGroup.vue'
import { claimFormServiceKey } from '@/services/ClaimFormService'
import { getErrorMessage, getErrorMessageForProperties } from '@/client/ErrorApiResponse'
import { useRoute, useRouter } from 'vue-router'
import { SaAlert, SaButton, SaErrorSummary, SaFieldRequirements } from '@sympauthy/design'
import CommonField from '@/components/CommonInputField.vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import BasePage from '@/components/BasePage.vue'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { useForm } from 'vee-validate'
import type { ClaimConfiguration } from '@/client/model/ClaimConfiguration'
import { useSessionContext } from '@/stores/SessionContextStore'
import { storeToRefs } from 'pinia'
import { getStateQueryParam, makeApiErrorRoute } from '@/router'
import {
  type PasswordRule,
  getPasswordRuleLabel,
  getPasswordRules,
  isPasswordRuleMet
} from '@/utils/PasswordRuleUtils'
import { chosenPasswordSchema } from '@/utils/ValidationUtils'
import { useFormErrors } from '@/utils/FormUtils'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const claimFormService = injectRequired(claimFormServiceKey)
const signUpApi = injectRequired(signUpApiKey)

const isLoading = ref(true)
const errorMessage = ref<string>()

const signUpClaims = ref<Array<ClaimConfiguration>>([])
const passwordEnabled = ref(false)
const passwordRules = ref<Array<PasswordRule>>([])
const signInRedirectUrl = ref<string>()
const cancelUrl = ref<string>()

const { clientName } = storeToRefs(useSessionContext())

const validationSchema = computed(() => {
  const schema: Record<string, Schema> = {
    ...claimFormService.getSignUpSchemasForClaimConfigs(signUpClaims.value)
  }
  if (passwordEnabled.value) {
    schema.password = chosenPasswordSchema(passwordRules.value)
  }
  return object(schema)
})

const { handleSubmit, isSubmitting, values, errors, validateField, setValues } = useForm({
  validationSchema: validationSchema
})
const { busy, moveOn } = useSubmission(router, isSubmitting)

// The fields in the order they are drawn, each named as the `id` of its control.
const fields = computed(() => [
  ...claimFormService.getDrawnClaimIds(signUpClaims.value),
  ...(passwordEnabled.value ? ['password'] : [])
])

const { serverErrors, summary, summaryErrors, onFieldsFailed } = useFormErrors(
  { values, errors, isSubmitting, validateField },
  fields
)

// Worded once per rule, and only ticked as the person types.
const labelledPasswordRules = computed(() =>
  passwordRules.value.map((rule) => ({ rule, label: getPasswordRuleLabel(rule) }))
)
const passwordRequirements = computed(() =>
  labelledPasswordRules.value.map(({ rule, label }) => ({
    label,
    met: isPasswordRuleMet(rule, values.password)
  }))
)

const submit = handleSubmit(
  async (values: any) => {
    const result = await signUpApi.signUp(values)
    if (result instanceof SuccessApiResponse) {
      await moveOn(result.content.redirect_url)
      return
    }
    // An error the server answers under a field stands there; any other is the alert's.
    const propertyErrors = Object.entries(getErrorMessageForProperties(result) ?? {})
    const fieldErrors = propertyErrors.filter(([field]) => fields.value.includes(field))
    const otherErrors = propertyErrors.filter(([field]) => !fields.value.includes(field))
    if (fieldErrors.length > 0) {
      onFieldsFailed(Object.fromEntries(fieldErrors))
      // The general description only restates the fields' errors, which stand under them.
      errorMessage.value = otherErrors.map(([, message]) => message).join(' ') || undefined
    } else {
      serverErrors.value = {}
      errorMessage.value = getErrorMessage(result)
    }
  },
  () => onFieldsFailed()
)

function onSubmit(event: Event) {
  // The alert goes each time "Continue" is pressed, whether the form is then sent or not.
  errorMessage.value = undefined
  return submit(event)
}

async function onSignInClick(event: MouseEvent) {
  if (!isClickInPlace(event)) {
    return
  }
  event.preventDefault()
  // A sign-up in flight would still move the person on once it answers, away from the sign-in page.
  if (busy.value || !signInRedirectUrl.value) {
    return
  }
  await redirectOrPush(router, signInRedirectUrl.value)
}

onMounted(async () => {
  const response = await signUpApi.fetchSignUp()
  if (response instanceof SuccessApiResponse) {
    // The sign-up step does not apply: the server tells us where to go instead.
    if (response.content.redirect_url) {
      await redirectOrPush(router, response.content.redirect_url)
      return
    }
    const identifierClaims = response.content.password?.identifier_claims ?? []
    signUpClaims.value = identifierClaims
    // A claim the invitation locks is drawn filled in with its value, and sent with the form as it is.
    // Not checked yet: the person has filled in nothing.
    setValues(
      Object.fromEntries(
        identifierClaims
          .filter((claim) => claim.locked && claim.value !== undefined)
          .map((claim) => [claim.id, claim.value])
      ),
      false
    )
    passwordEnabled.value = response.content.password != null
    passwordRules.value = getPasswordRules(response.content.password?.password_rules)
    signInRedirectUrl.value = response.content.sign_in_redirect_url
    cancelUrl.value = response.content.cancel_url
    isLoading.value = false
  } else {
    await router.replace(makeApiErrorRoute(getStateQueryParam(route), response))
  }
})
</script>

<template>
  <base-page :cancel-disabled="busy" :cancel-url="cancelUrl">
    <div class="flex w-full flex-col items-center gap-6">
      <title-content-card :loading="isLoading">
        <template v-slot:title>
          {{ t('pages.sign_up.title') }}
        </template>
        <template v-if="clientName" v-slot:subtitle>
          <i18n-t keypath="pages.sign_up.client">
            <template v-slot:client>
              <strong class="font-semibold text-gray-900">{{ clientName }}</strong>
            </template>
          </i18n-t>
        </template>
        <template v-slot:default>
          <!-- A failure that is no field's: announced where it appears, it moves no focus. -->
          <sa-alert v-if="errorMessage">
            {{ errorMessage }}
          </sa-alert>

          <form class="flex flex-col gap-4" @submit="onSubmit">
            <sa-error-summary ref="summary" :errors="summaryErrors" />

            <claims-input-group
              :claims="signUpClaims"
              :disabled="busy"
              :error-messages="serverErrors"
            />

            <common-field
              v-if="passwordEnabled"
              :disabled="busy"
              :error-message="serverErrors['password']"
              :label="t('common.password')"
              autocomplete="new-password"
              name="password"
              revealable
              type="password"
            >
              <template v-if="passwordRequirements.length > 0" #requirements>
                <sa-field-requirements :requirements="passwordRequirements" />
              </template>
            </common-field>

            <sa-button :loading="busy" size="large" type="submit">
              <template v-slot:default>
                {{ t('common.continue') }}
              </template>
              <template v-slot:loading>
                {{ t('pages.sign_up.signing_up') }}
              </template>
            </sa-button>
          </form>
        </template>
      </title-content-card>

      <i18n-t
        v-if="signInRedirectUrl"
        keypath="pages.sign_up.already_have_account"
        tag="p"
        class="text-center"
      >
        <a v-bind="linkAttributes(signInRedirectUrl, busy)" class="sa-link" @click="onSignInClick">
          {{ t('pages.sign_up.sign_in_action') }}
        </a>
      </i18n-t>
    </div>
  </base-page>
</template>
