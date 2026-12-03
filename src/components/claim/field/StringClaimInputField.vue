<script lang="ts" setup>
import type { ClaimInputFieldOptions } from '@/services/ClaimFormService'
import CommonField from '@/components/CommonInputField.vue'

interface Props {
  options: ClaimInputFieldOptions
  errorMessage?: string
  hint?: string
  disabled?: boolean
  loading?: boolean
  locked?: boolean
}

withDefaults(defineProps<Props>(), {
  disabled: false,
  loading: false,
  locked: false
})
</script>

<template>
  <common-field
    :disabled="disabled"
    :error-message="errorMessage"
    :hint="hint"
    :label="options.claim.name"
    :loading="loading"
    :name="options.claim.id"
    :locked="locked"
    autocomplete="off"
    type="text"
  />
</template>

<style scoped></style>
