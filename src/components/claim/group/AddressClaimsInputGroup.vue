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

const formattedOptions = computed(() => props.options.getClaimOptions(OpenIdClaim.FORMATTED))
const streetAddressOptions = computed(() =>
  props.options.getClaimOptions(OpenIdClaim.STREET_ADDRESS)
)
const localityOptions = computed(() => props.options.getClaimOptions(OpenIdClaim.LOCALITY))
const regionOptions = computed(() => props.options.getClaimOptions(OpenIdClaim.REGION))
const postalCodeOptions = computed(() => props.options.getClaimOptions(OpenIdClaim.POSTAL_CODE))
const countryOptions = computed(() => props.options.getClaimOptions(OpenIdClaim.COUNTRY))

const shouldDisplayFormatted = computed(() => props.options.isWholeDrawn())
const shouldDisplaySplitAddress = computed(() => props.options.arePartsDrawn())
</script>

<template>
  <template v-if="shouldDisplayFormatted">
    <claim-input-field
      v-if="formattedOptions"
      :disabled="disabled"
      :error-message="errorMessages?.[OpenIdClaim.FORMATTED]"
      :loading="loading"
      :options="formattedOptions"
      v-bind="$attrs"
    />
  </template>
  <template v-if="shouldDisplaySplitAddress">
    <claim-input-field
      v-if="streetAddressOptions"
      :disabled="disabled"
      :error-message="errorMessages?.[OpenIdClaim.STREET_ADDRESS]"
      :loading="loading"
      :options="streetAddressOptions"
      v-bind="$attrs"
    />
    <div class="flex flex-col gap-4 sm:flex-row">
      <claim-input-field
        v-if="localityOptions"
        :disabled="disabled"
        :error-message="errorMessages?.[OpenIdClaim.LOCALITY]"
        :loading="loading"
        :options="localityOptions"
        class="sm:flex-1"
        v-bind="$attrs"
      />
      <claim-input-field
        v-if="regionOptions"
        :disabled="disabled"
        :error-message="errorMessages?.[OpenIdClaim.REGION]"
        :loading="loading"
        :options="regionOptions"
        class="sm:flex-1"
        v-bind="$attrs"
      />
    </div>
    <div class="flex flex-col gap-4 sm:flex-row">
      <claim-input-field
        v-if="postalCodeOptions"
        :disabled="disabled"
        :error-message="errorMessages?.[OpenIdClaim.POSTAL_CODE]"
        :loading="loading"
        :options="postalCodeOptions"
        class="sm:flex-1"
        v-bind="$attrs"
      />
      <claim-input-field
        v-if="countryOptions"
        :disabled="disabled"
        :error-message="errorMessages?.[OpenIdClaim.COUNTRY]"
        :loading="loading"
        :options="countryOptions"
        class="sm:flex-1"
        v-bind="$attrs"
      />
    </div>
  </template>
</template>

<style scoped></style>
