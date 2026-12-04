<script lang="ts" setup>
import type { ClaimSection } from '@/services/ClaimFormService'
import ClaimInputField from '@/components/claim/field/ClaimInputField.vue'
import { isStandardClaimGroup } from '@/client/model/config/ClaimGroup'
import { useSessionContext } from '@/stores/SessionContextStore'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { getOwn } from '@/utils/ObjectUtils'

/**
 * The fields of the claims page, a group at a time: each group a fieldset headed by its name and
 * separated from the next by a rule, its fields sharing a row from the `sm` breakpoint where the
 * group's rows say so.
 */
interface Props {
  sections: Array<ClaimSection>
  /** The line under each field, by claim, where it has one. */
  hints?: Record<string, string | undefined>
  errorMessages?: Record<string, string>
  disabled?: boolean
  loading?: boolean
}

withDefaults(defineProps<Props>(), {
  disabled: false,
  loading: false
})

const { t } = useI18n()
const { clientName } = storeToRefs(useSessionContext())

// Written out, so that Tailwind finds each class.
const ROW_COLUMNS: Record<number, string> = {
  2: 'grid gap-4 sm:grid-cols-2',
  3: 'grid gap-4 sm:grid-cols-3'
}

function getHeading(section: ClaimSection): string {
  if (section.group === undefined) {
    return clientName.value
      ? t('components.claim_groups.client', { client: clientName.value })
      : t('components.claim_groups.no_client')
  }
  if (isStandardClaimGroup(section.group)) {
    return t(`components.claim_groups.${section.group}`)
  }
  return section.groupName ?? section.group
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div
      v-for="(section, index) of sections"
      :key="section.group ?? ''"
      :class="index > 0 ? 'border-t border-gray-200 pt-6' : ''"
    >
      <component :is="section.headed ? 'fieldset' : 'div'" class="min-w-0">
        <legend v-if="section.headed" class="flow-label mb-4 text-gray-900">
          {{ getHeading(section) }}
        </legend>
        <div class="flex flex-col gap-4">
          <div
            v-for="row of section.rows"
            :key="row.map((options) => options.getId()).join(' ')"
            :class="ROW_COLUMNS[row.length]"
          >
            <claim-input-field
              v-for="options of row"
              :key="options.getId()"
              :disabled="disabled"
              :error-message="getOwn(errorMessages, options.claim.id)"
              :hint="getOwn(hints, options.claim.id)"
              :loading="loading"
              :optional="!options.claim.required && !options.claim.locked"
              :options="options"
            />
          </div>
        </div>
      </component>
    </div>
  </div>
</template>
