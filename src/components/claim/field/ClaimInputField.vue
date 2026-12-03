<script lang="ts" setup>
import type { Component } from 'vue'
import type { ClaimInputFieldOptions } from '@/services/ClaimFormService'
import type { ClaimType } from '@/client/model/config/ClaimType'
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

// Each field draws `hint` and `locked` on its control, taking them as props or through its root.
const FIELDS: Record<ClaimType, Component> = {
  string: StringClaimInputField,
  email: StringClaimInputField,
  timezone: TimeZoneClaimInputField,
  date: DateClaimInputField,
  phone_number: PhoneNumberClaimInputField
}

const { t } = useI18n()

const field = FIELDS[props.options.claim.type]
// A claim the invitation locks is the person's to read, not to change: the hint says why.
const locked = props.options.claim.locked === true
const hint = locked ? t('components.claim_input_field.locked') : undefined
</script>

<template>
  <component
    :is="field"
    :disabled="disabled"
    :error-message="errorMessage"
    :hint="hint"
    :loading="loading"
    :locked="locked"
    :options="options"
  />
</template>

<style scoped></style>
