<script lang="ts" setup>
import type { Component } from 'vue'
import type { ClaimInputFieldOptions } from '@/services/ClaimFormService'
import type { ClaimType } from '@/client/model/config/ClaimType'
import StringClaimInputField from '@/components/claim/field/StringClaimInputField.vue'
import TimeZoneClaimInputField from '@/components/claim/field/TimeZoneClaimInputField.vue'
import DateClaimInputField from '@/components/claim/field/DateClaimInputField.vue'
import LocaleClaimInputField from '@/components/claim/field/LocaleClaimInputField.vue'
import PhoneNumberClaimInputField from '@/components/claim/field/PhoneNumberClaimInputField.vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { getOwn } from '@/utils/ObjectUtils'

interface Props {
  options: ClaimInputFieldOptions
  errorMessage?: string
  /**
   * The line under the field, where the page words one. Without it, a claim the invitation locks
   * says why it cannot change, and any other says nothing.
   */
  hint?: string
  /** Marks the field "(optional)" after its label, for one the person may leave empty. */
  optional?: boolean
  disabled?: boolean
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  optional: false,
  disabled: false,
  loading: false
})

// Each field draws `hint`, `optional` and `locked` on its control, taking them as props or through
// its root. A type with no field of its own, as `number`, is drawn as text.
const FIELDS: Partial<Record<ClaimType, Component>> = {
  string: StringClaimInputField,
  email: StringClaimInputField,
  timezone: TimeZoneClaimInputField,
  date: DateClaimInputField,
  locale: LocaleClaimInputField,
  phone_number: PhoneNumberClaimInputField
}

const { t } = useI18n()

const field = getOwn(FIELDS, props.options.claim.type) ?? StringClaimInputField
// A claim the invitation locks is the person's to read, not to change: the hint says why.
const locked = props.options.claim.locked === true
const hint = computed(
  () => props.hint ?? (locked ? t('components.claim_input_field.locked') : undefined)
)
</script>

<template>
  <component
    :is="field"
    :disabled="disabled"
    :error-message="errorMessage"
    :hint="hint"
    :loading="loading"
    :locked="locked"
    :optional="optional"
    :options="options"
  />
</template>

<style scoped></style>
