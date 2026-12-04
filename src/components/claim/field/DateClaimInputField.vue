<script lang="ts" setup>
import type { ClaimInputFieldOptions } from '@/services/ClaimFormService'
import { SaField, SaInput, SaSelect } from '@sympauthy/design'
import { useField } from 'vee-validate'
import { useI18n } from 'vue-i18n'
import { computed, reactive, ref, useId, watch } from 'vue'
import CommonFieldSkeleton from '@/components/CommonFieldSkeleton.vue'
import { getLocale } from '@/i18n'
import { useFieldChecks } from '@/utils/FormUtils'
import { OpenIdClaim } from '@/utils/OpenIdClaim'
import {
  type DateParts,
  fromDateParts,
  getMonthNames,
  isSameDateValue,
  toDateParts
} from '@/utils/DateUtils'

/**
 * A date as a day, a month picked by its name and a year of four digits. The field holds the date
 * as a claim holds it, `YYYY-MM-DD`, once its parts make a real one, an empty text while none is
 * entered, and the parts themselves otherwise, for its check to say what is wrong with them.
 */
interface Props {
  options: ClaimInputFieldOptions
  errorMessage?: string
  /** A line under the field, for what its label does not say. */
  hint?: string
  /** Marks the field "(optional)" after its label, for one the person may leave empty. */
  optional?: boolean
  disabled?: boolean
  loading?: boolean
  /** Draws a value the person reads and cannot change, marked with a lock. */
  locked?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  optional: false,
  disabled: false,
  loading: false,
  locked: false
})

const { t } = useI18n()
const { checkedOnChange, left } = useFieldChecks()

const {
  value,
  errorMessage: validationErrorMessage,
  handleBlur
} = useField<string | DateParts | undefined>(() => props.options.claim.id, undefined, {
  validateOnValueUpdate: checkedOnChange
})

const error = computed(() => props.errorMessage ?? validationErrorMessage.value)

// Each part as the person typed it, which the field's value would not keep: a day typed "9" would
// come back "09".
const parts = reactive<DateParts>(toDateParts(value.value))

// A value set from outside, as the one the page starts the field with, is drawn in the parts.
watch(value, (newValue) => {
  if (!isSameDateValue(newValue, fromDateParts(parts))) {
    Object.assign(parts, toDateParts(newValue))
  }
})

function update(part: keyof DateParts, text: string) {
  parts[part] = text
  value.value = fromDateParts(parts)
}

const monthNames = getMonthNames(getLocale())

// The day takes the claim's id, so that the label and an error summary's link lead to it.
const monthId = useId()
const yearId = useId()

// A browser fills a birthdate in a part at a time.
const isBirthdate = props.options.claim.id === OpenIdClaim.BIRTHDATE
const autocomplete = (part: string) => (isBirthdate ? `bday-${part}` : 'off')

const group = ref<HTMLElement>()

function onFocusOut(event: FocusEvent) {
  // Moving from a part to another is not leaving the field.
  if (group.value?.contains(event.relatedTarget as Node | null)) {
    return
  }
  left(event, handleBlur)
}
</script>

<template>
  <sa-field
    :error="error"
    :for="options.claim.id"
    :hint="hint"
    :label="options.claim.name"
    :optional="optional"
  >
    <!-- Named by the field's label, so that the month and the year are read as parts of it. -->
    <div
      v-if="!loading"
      ref="group"
      :aria-label="options.claim.name"
      class="flex gap-3"
      role="group"
      @focusout="onFocusOut"
    >
      <!-- A locked part draws a lock where its digits would go, so it is wider. -->
      <div :class="locked ? 'w-20' : 'w-16'" class="flex shrink-0 flex-col gap-1">
        <label :for="options.claim.id" class="text-sm text-gray-500">
          {{ t('components.date_claim_input_field.day') }}
        </label>
        <sa-input
          :id="options.claim.id"
          :autocomplete="autocomplete('day')"
          :disabled="disabled"
          :invalid="error !== undefined"
          :locked="locked"
          :model-value="parts.day"
          inputmode="numeric"
          maxlength="2"
          @update:model-value="update('day', $event)"
        />
      </div>
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <label :for="monthId" class="text-sm text-gray-500">
          {{ t('components.date_claim_input_field.month') }}
        </label>
        <sa-select
          :id="monthId"
          :autocomplete="autocomplete('month')"
          :disabled="disabled"
          :invalid="error !== undefined"
          :locked="locked"
          :model-value="parts.month"
          @update:model-value="update('month', $event)"
        >
          <option value="">{{ t('components.date_claim_input_field.month') }}</option>
          <option
            v-for="(monthName, index) of monthNames"
            :key="index"
            :value="String(index + 1).padStart(2, '0')"
          >
            {{ monthName }}
          </option>
        </sa-select>
      </div>
      <div :class="locked ? 'w-24' : 'w-20'" class="flex shrink-0 flex-col gap-1">
        <label :for="yearId" class="text-sm text-gray-500">
          {{ t('components.date_claim_input_field.year') }}
        </label>
        <sa-input
          :id="yearId"
          :autocomplete="autocomplete('year')"
          :disabled="disabled"
          :invalid="error !== undefined"
          :locked="locked"
          :model-value="parts.year"
          inputmode="numeric"
          maxlength="4"
          @update:model-value="update('year', $event)"
        />
      </div>
    </div>
    <common-field-skeleton v-else />
  </sa-field>
</template>
