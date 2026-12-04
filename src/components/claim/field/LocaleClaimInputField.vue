<script lang="ts" setup>
import type { ClaimInputFieldOptions } from '@/services/ClaimFormService'
import { SaCombobox, SaField } from '@sympauthy/design'
import { useI18n } from 'vue-i18n'
import { computed, onMounted, ref } from 'vue'
import { injectRequired } from '@/utils/VueUtils'
import { localeApiKey } from '@/client/api/LocaleApi'
import type { LocaleResource } from '@/client/model/LocaleResource'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import CommonFieldSkeleton from '@/components/CommonFieldSkeleton.vue'
import { toLanguageOptions } from '@/utils/LanguageUtils'
import { findLocale, getBrowserLanguages } from '@/utils/LocaleUtils'
import { usePickerField } from '@/utils/PickerUtils'
import { OpenIdClaim } from '@/utils/OpenIdClaim'

/** A language, picked from the ones the server lists for the claim. The field holds its tag. */
interface Props {
  options: ClaimInputFieldOptions
  errorMessage?: string
  /** A line under the field, for what its label does not say. */
  hint?: string
  /** Marks the field "(optional)" after its label, for one the person may leave empty. */
  optional?: boolean
  disabled?: boolean
  loading?: boolean
  /** Draws a value the person reads and cannot change, marked with a lock: the list does not open. */
  locked?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  optional: false,
  disabled: false,
  loading: false,
  locked: false
})

const { t } = useI18n()
const localeApi = injectRequired(localeApiKey)

const { value, error, hint, pick, startOnDetected, onFocusOut } = usePickerField(
  props,
  OpenIdClaim.LOCALE,
  () => t('components.locale_claim_input_field.detected')
)

// Loaded even for a locked language, which shows the name the list gives it. It is loading from its
// first draw, so that the combobox is not drawn before it.
const isLoadingLocales = ref(true)
const locales = ref<Array<LocaleResource>>([])

const loadLocales = async () => {
  try {
    const response = await localeApi.fetchLocales(props.options.claim.id)
    if (response instanceof SuccessApiResponse) {
      locales.value = response.content
    }
  } finally {
    isLoadingLocales.value = false
  }
}

const languageOptions = computed(() => toLanguageOptions(locales.value, value.value))

// The first of the browser's languages the list holds, matched as the pages' own language is.
const suggestedLocale = computed(() =>
  findLocale(
    getBrowserLanguages(),
    locales.value.map((it) => it.id)
  )
)

onMounted(async () => {
  await loadLocales()
  startOnDetected(suggestedLocale.value)
})
</script>

<template>
  <sa-field
    :error="error"
    :for="options.claim.id"
    :hint="hint"
    :label="options.claim.name"
    :optional="optional"
  >
    <sa-combobox
      v-if="!loading && !isLoadingLocales"
      :id="options.claim.id"
      :disabled="disabled"
      :invalid="error !== undefined"
      :locked="locked"
      :model-value="value ?? ''"
      :options="languageOptions"
      :placeholder="t('components.locale_claim_input_field.placeholder')"
      :search-placeholder="t('components.locale_claim_input_field.search')"
      :suggested-label="t('components.locale_claim_input_field.suggested')"
      :suggested-value="suggestedLocale"
      @focusout="onFocusOut"
      @update:model-value="pick"
    />
    <common-field-skeleton v-else />
  </sa-field>
</template>
