<script lang="ts" setup>
import type { ClaimInputFieldOptions } from '@/services/ClaimFormService'
import { SaCombobox, SaField } from '@sympauthy/design'
import { useField } from 'vee-validate'
import { useI18n } from 'vue-i18n'
import { computed, onMounted, ref } from 'vue'
import { injectRequired } from '@/utils/VueUtils'
import { timeZoneApiKey } from '@/client/api/TimeZoneApi'
import type { TimeZoneResource } from '@/client/model/TimeZoneResource'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { getLocale } from '@/i18n'
import CommonFieldSkeleton from '@/components/CommonFieldSkeleton.vue'
import {
  findTimeZoneOption,
  getDeviceTimeZone,
  getTimeZoneOffset,
  insertTimeZoneOption,
  toTimeZoneOption,
  toTimeZoneOptions
} from '@/utils/TimeZoneUtils'
import { isLeavingPicker, startsOnDetected } from '@/utils/PickerUtils'
import { useFieldChecks } from '@/utils/FormUtils'
import { OpenIdClaim } from '@/utils/OpenIdClaim'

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
const timeZoneApi = injectRequired(timeZoneApiKey)
const { checkedOnChange, left } = useFieldChecks()

// we don't provide any rules here because we are using form-level validation
// https://vee-validate.logaretm.com/v4/guide/validation#form-level-validation
const {
  value,
  errorMessage: validationErrorMessage,
  handleBlur,
  handleChange,
  setValue
} = useField<string | undefined>(() => props.options.claim.id, undefined, {
  validateOnValueUpdate: checkedOnChange
})

const error = computed(() => props.errorMessage ?? validationErrorMessage.value)

// A locked time zone never opens its list, so it has no list to load. Any other is loading from its
// first draw, so that the combobox is not drawn before it.
const isLoadingTimeZones = ref(!props.locked)
const timeZones = ref<Array<TimeZoneResource>>([])

const loadTimeZones = async () => {
  try {
    const response = await timeZoneApi.fetchTimeZones(props.options.claim.id)
    if (response instanceof SuccessApiResponse) {
      timeZones.value = response.content
    }
  } finally {
    isLoadingTimeZones.value = false
  }
}

const collator = new Intl.Collator(getLocale())
const otherLabel = t('components.tz_claim_input_field.other')

// Sorted once, as the list loads, rather than each time a time zone is chosen.
const listedOptions = computed(() => toTimeZoneOptions(timeZones.value, otherLabel, collator))

const timeZoneOptions = computed(() => {
  // The field shows the chosen option: a value the list lacks, as a locked one whose list is never
  // loaded, is listed at its place, with the offset the browser knows for it.
  const chosen = value.value
  if (!chosen || listedOptions.value.some((it) => it.value === chosen)) {
    return listedOptions.value
  }
  const option = toTimeZoneOption({ id: chosen, offset: getTimeZoneOffset(chosen) }, otherLabel)
  return insertTimeZoneOption(listedOptions.value, option, collator)
})

const deviceTimeZone = getDeviceTimeZone()
// The list may name the device's time zone by another of its names.
const suggestedTimeZone = computed(() => findTimeZoneOption(listedOptions.value, deviceTimeZone))

// The device's time zone the field started on, where it started on it.
const detectedTimeZone = ref<string>()
const shownHint = computed(() =>
  detectedTimeZone.value !== undefined && value.value === detectedTimeZone.value
    ? t('components.tz_claim_input_field.detected')
    : props.hint
)

function onFocusOut(event: FocusEvent) {
  if (isLeavingPicker(event)) {
    left(event, handleBlur)
  }
}

onMounted(async () => {
  if (props.locked) {
    return
  }
  await loadTimeZones()
  if (startsOnDetected(props.options.claim, OpenIdClaim.ZONEINFO) && suggestedTimeZone.value) {
    detectedTimeZone.value = suggestedTimeZone.value
    setValue(suggestedTimeZone.value, false)
  }
})
</script>

<template>
  <sa-field
    :error="error"
    :for="options.claim.id"
    :hint="shownHint"
    :label="options.claim.name"
    :optional="optional"
  >
    <sa-combobox
      v-if="!loading && !isLoadingTimeZones"
      :id="options.claim.id"
      :disabled="disabled"
      :invalid="error !== undefined"
      :locked="locked"
      :model-value="value ?? ''"
      :options="timeZoneOptions"
      :placeholder="t('components.tz_claim_input_field.placeholder')"
      :search-placeholder="t('components.tz_claim_input_field.search')"
      :suggested-label="t('components.tz_claim_input_field.suggested')"
      :suggested-value="suggestedTimeZone"
      @focusout="onFocusOut"
      @update:model-value="handleChange"
    />
    <common-field-skeleton v-else />
  </sa-field>
</template>

<style scoped></style>
