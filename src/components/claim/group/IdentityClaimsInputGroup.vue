<script lang="ts" setup>
import type { ClaimInputGroupOptions } from '@/services/ClaimFormService'
import ClaimInputField from '@/components/claim/field/ClaimInputField.vue'
import { OpenIdClaim } from '@/utils/OpenIdClaim'
import { computed } from 'vue'

interface Props {
  options: ClaimInputGroupOptions
  errorMessages?: Record<string, string>
  disabled?: boolean
  loading?: boolean
}

defineOptions({
  inheritAttrs: false
})

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  loading: false
})

const nameOptions = computed(() => props.options.getClaimOptions(OpenIdClaim.NAME))
const givenNameOptions = computed(() => props.options.getClaimOptions(OpenIdClaim.GIVEN_NAME))
const middleNameOptions = computed(() => props.options.getClaimOptions(OpenIdClaim.MIDDLE_NAME))
const familyNameOptions = computed(() => props.options.getClaimOptions(OpenIdClaim.FAMILY_NAME))
const shouldDisplayName = computed(() => props.options.isWholeDrawn())
const shouldDisplaySplitName = computed(() => props.options.arePartsDrawn())
</script>

<template>
  <template v-if="shouldDisplayName">
    <claim-input-field
      v-if="nameOptions"
      :disabled="disabled"
      :error-message="errorMessages?.[OpenIdClaim.NAME]"
      :loading="loading"
      :options="nameOptions"
      v-bind="$attrs"
    />
  </template>
  <div v-if="shouldDisplaySplitName" class="flex flex-col gap-4 sm:flex-row">
    <claim-input-field
      v-if="givenNameOptions"
      :disabled="disabled"
      :error-message="errorMessages?.[OpenIdClaim.GIVEN_NAME]"
      :loading="loading"
      :options="givenNameOptions"
      class="sm:flex-1"
      v-bind="$attrs"
    />
    <claim-input-field
      v-if="middleNameOptions"
      :disabled="disabled"
      :error-message="errorMessages?.[OpenIdClaim.MIDDLE_NAME]"
      :loading="loading"
      :options="middleNameOptions"
      class="sm:flex-1"
      v-bind="$attrs"
    />
    <claim-input-field
      v-if="familyNameOptions"
      :disabled="disabled"
      :error-message="errorMessages?.[OpenIdClaim.FAMILY_NAME]"
      :loading="loading"
      :options="familyNameOptions"
      class="sm:flex-1"
      v-bind="$attrs"
    />
  </div>
</template>

<style scoped></style>
