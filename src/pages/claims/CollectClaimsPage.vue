<script lang="ts" setup>
import BasePage from '@/components/BasePage.vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { injectRequired, redirectOrPush, useSubmission } from '@/utils/VueUtils'
import { object } from 'yup'
import { useForm } from 'vee-validate'
import ClaimGroupsInput from '@/components/claim/group/ClaimGroupsInput.vue'
import { computed, onMounted, ref } from 'vue'
import { getErrorMessage } from '@/client/ErrorApiResponse'
import { claimApiKey } from '@/client/api/ClaimApi'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { SaAlert, SaButton, SaErrorSummary } from '@sympauthy/design'
import type { ClaimValueResource } from '@/client/model/ClaimValueResource'
import { claimFormServiceKey, type ClaimWithValues } from '@/services/ClaimFormService'
import { useSessionContext } from '@/stores/SessionContextStore'
import { storeToRefs } from 'pinia'
import { useFormErrors } from '@/utils/FormUtils'
import { useDisplayNameFollowing } from '@/utils/DisplayNameUtils'
import { OpenIdClaim } from '@/utils/OpenIdClaim'
import { useBack } from '@/utils/BackUtils'

const { t } = useI18n()
const router = useRouter()
const claimApi = injectRequired(claimApiKey)
const claimFormService = injectRequired(claimFormServiceKey)

const isLoadingClaims = ref<boolean>(false)

const fetchErrorMessage = ref<string | undefined>(undefined)
const submitErrorMessage = ref<string | undefined>(undefined)

const claims = ref<Array<ClaimValueResource>>([])
const cancelUrl = ref<string>()
const backUrl = ref<string>()

const { clientName } = storeToRefs(useSessionContext())

const sections = computed(() => claimFormService.getClaimSections(claims.value))
const drawnClaims = computed(() => claimFormService.getSectionsClaims(sections.value))

const validationSchema = computed(() =>
  object(claimFormService.getSchemasForClaims(drawnClaims.value))
)

const { handleSubmit, isSubmitting, values, errors, validateField, setValues, setFieldValue } =
  useForm({
    validationSchema
  })
const { busy, moveOn } = useSubmission(router, isSubmitting)

const back = useBack({
  backUrl,
  busy: () => isLoadingClaims.value || busy.value,
  loadFailed: () => fetchErrorMessage.value !== undefined
})
// Nothing in the card can be used while a submission or a back is on its way.
const locked = computed(() => busy.value || back.goingBack)

// The fields in the order they are drawn, each named as the `id` of its control.
const fields = computed(() => drawnClaims.value.map((claim) => claim.id))

const { serverErrors, summary, summaryErrors, onFieldsFailed, onRefused } = useFormErrors(
  { values, errors, isSubmitting, validateField },
  fields
)

const displayNameParts = computed(() => claimFormService.getDisplayNameParts(sections.value))
const displayName = useDisplayNameFollowing({ values, setFieldValue }, displayNameParts)

const hints = computed(() =>
  Object.fromEntries(drawnClaims.value.map((claim) => [claim.id, getHint(claim)]))
)

function getHint(claim: ClaimWithValues): string | undefined {
  if (claim.id === OpenIdClaim.NAME && displayName.following.value) {
    return clientName.value
      ? t('components.claim_input_field.display_name', { client: clientName.value })
      : t('components.claim_input_field.display_name_no_client')
  }
  if (claim.locked) {
    return t('components.claim_input_field.locked')
  }
  return claim.hint ?? undefined
}

const loadClaims = async () => {
  if (isLoadingClaims.value) return
  isLoadingClaims.value = true

  fetchErrorMessage.value = undefined

  const response = await claimApi.fetchClaims()
  if (response instanceof SuccessApiResponse) {
    if (response.content.claims !== undefined) {
      claims.value = claimFormService.dropLocksWithoutValue(response.content.claims)
      cancelUrl.value = response.content.cancel_url
      backUrl.value = response.content.back_url
      const initialValues = claimFormService.getInitialValues(claims.value)
      // Not checked yet: the person has filled in nothing.
      setValues(initialValues, false)
      displayName.start(initialValues[OpenIdClaim.NAME] !== undefined)
    } else if (response.content.redirect_url !== undefined) {
      await redirectOrPush(router, response.content.redirect_url)
    }
  } else {
    fetchErrorMessage.value = getErrorMessage(response)
  }

  isLoadingClaims.value = false
}

const submit = handleSubmit(
  async (values: any) => {
    const response = await claimApi.collectClaims(values)
    if (response instanceof SuccessApiResponse) {
      await moveOn(response.content.redirect_url)
    } else {
      submitErrorMessage.value = onRefused(response)
    }
  },
  () => onFieldsFailed()
)

function onSubmit(event: Event) {
  // The alert goes each time "Continue" is pressed, whether the form is then sent or not.
  submitErrorMessage.value = undefined
  return submit(event)
}

onMounted(async () => {
  await loadClaims()
})
</script>

<template>
  <base-page :back="back" :cancel-disabled="busy" :cancel-url="cancelUrl">
    <div class="flex justify-center w-full">
      <title-content-card size="large" :loading="isLoadingClaims" :error="fetchErrorMessage">
        <template v-slot:title>
          {{ t('pages.collect_claims.title') }}
        </template>
        <template v-if="clientName" v-slot:subtitle>
          <i18n-t keypath="pages.collect_claims.client">
            <template v-slot:client>
              <strong class="font-semibold text-gray-900">{{ clientName }}</strong>
            </template>
          </i18n-t>
        </template>

        <!-- A failure that is no field's: announced where it appears, it moves no focus. -->
        <sa-alert v-if="submitErrorMessage">
          {{ submitErrorMessage }}
        </sa-alert>

        <form class="flex flex-col gap-6" @submit="onSubmit">
          <sa-error-summary ref="summary" :errors="summaryErrors" />

          <claim-groups-input
            :disabled="locked"
            :error-messages="serverErrors"
            :hints="hints"
            :sections="sections"
          />

          <sa-button :disabled="back.goingBack" :loading="busy" size="large" type="submit">
            <template v-slot:default>
              {{ t('common.continue') }}
            </template>
            <template v-slot:loading>
              {{ t('pages.collect_claims.updating') }}
            </template>
          </sa-button>
        </form>
      </title-content-card>
    </div>
  </base-page>
</template>
