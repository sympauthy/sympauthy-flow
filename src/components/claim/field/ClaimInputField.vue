<script lang="ts" setup>
import type { ClaimInputFieldOptions } from '@/services/ClaimFormService'
import StringClaimInputField from '@/components/claim/field/StringClaimInputField.vue'
import TimeZoneClaimInputField from '@/components/claim/field/TimeZoneClaimInputField.vue'
import DateClaimInputField from '@/components/claim/field/DateClaimInputField.vue'
import PhoneNumberClaimInputField from '@/components/claim/field/PhoneNumberClaimInputField.vue'
import { useI18n } from 'vue-i18n'

interface Props {
  options: ClaimInputFieldOptions
  errorMessage?: string
  disabled?: boolean
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  loading: false
})

const { t } = useI18n()

const type = props.options.claim.type
// A claim the invitation locks is the person's to read, not to change: the hint says why.
const locked = props.options.claim.locked === true
const hint = locked ? t('components.claim_input_field.locked') : undefined
</script>

<template>
  <template v-if="type === 'string' || type === 'email'">
    <string-claim-input-field
      :disabled="disabled"
      :error-message="errorMessage"
      :hint="hint"
      :loading="loading"
      :options="options"
      :locked="locked"
      v-bind="$attrs"
    />
  </template>
  <template v-if="type === 'timezone'">
    <time-zone-claim-input-field
      :disabled="disabled"
      :error-message="errorMessage"
      :hint="hint"
      :loading="loading"
      :options="options"
      :locked="locked"
      v-bind="$attrs"
    />
  </template>
  <template v-if="type === 'date'">
    <date-claim-input-field
      :disabled="disabled"
      :error-message="errorMessage"
      :hint="hint"
      :loading="loading"
      :options="options"
      :locked="locked"
      v-bind="$attrs"
    />
  </template>
  <template v-if="type === 'phone_number'">
    <phone-number-claim-input-field
      :disabled="disabled"
      :error-message="errorMessage"
      :hint="hint"
      :loading="loading"
      :options="options"
      :locked="locked"
      v-bind="$attrs"
    />
  </template>
</template>

<style scoped></style>
