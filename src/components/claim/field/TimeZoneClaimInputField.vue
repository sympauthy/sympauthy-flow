<script lang="ts" setup>
import type { ClaimInputFieldOptions } from '@/services/ClaimFormService'
import { SaCombobox, SaField, SaSkeleton } from '@sympauthy/design'
import { useField } from 'vee-validate'
import { useI18n } from 'vue-i18n'
import { computed, onMounted, ref } from 'vue'
import { injectRequired } from '@/utils/VueUtils'
import { timeZoneApiKey } from '@/client/api/TimeZoneApi'
import type { TimeZoneResource } from '@/client/model/TimeZoneResource'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import { getDeviceTimeZone, toTimeZoneOption, toTimeZoneOptions } from '@/utils/TimeZoneUtils'

interface Props {
  options: ClaimInputFieldOptions
  errorMessage?: string
  /** A line under the field, for what its label does not say. */
  hint?: string
  disabled?: boolean
  loading?: boolean
  /** Draws a value the person reads and cannot change, marked with a lock: the list does not open. */
  locked?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  loading: false,
  locked: false
})

const { t } = useI18n()
const timeZoneApi = injectRequired(timeZoneApiKey)

// we don't provide any rules here because we are using form-level validation
// https://vee-validate.logaretm.com/v4/guide/validation#form-level-validation
const {
  value,
  errorMessage: validationErrorMessage,
  handleChange
} = useField<string | undefined>(() => props.options.claim.id)

const error = computed(() => props.errorMessage ?? validationErrorMessage.value)

const isLoadingTimeZones = ref(false)
const timeZones = ref<Array<TimeZoneResource>>([])

const loadTimeZones = async () => {
  if (isLoadingTimeZones.value) return
  isLoadingTimeZones.value = true

  const response = await timeZoneApi.fetchTimeZones(props.options.claim.id)
  if (response instanceof SuccessApiResponse) {
    timeZones.value = response.content
  }

  isLoadingTimeZones.value = false
}

const timeZoneOptions = computed(() => {
  const options = toTimeZoneOptions(timeZones.value)
  // The field shows the chosen option: a value the list lacks, as a locked one whose list is never
  // loaded, is listed on its own so that it is still shown.
  const chosen = value.value
  if (chosen && !options.some((it) => it.value === chosen)) {
    return [toTimeZoneOption({ id: chosen }), ...options]
  }
  return options
})

const deviceTimeZone = getDeviceTimeZone()

onMounted(async () => {
  // A locked time zone never opens its list, so it has no list to show.
  if (!props.locked) {
    await loadTimeZones()
  }
})
</script>

<template>
  <sa-field :error="error" :for="options.claim.id" :hint="hint" :label="options.claim.name">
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
      :suggested-value="deviceTimeZone"
      @update:model-value="handleChange"
    />
    <div v-else class="sa-control flex flex-col justify-center">
      <sa-skeleton class="h-4 max-w-[40%]" />
    </div>
  </sa-field>
</template>

<style scoped></style>
