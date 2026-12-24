<script lang="ts">
import {
  DevicePhoneMobileIcon,
  EnvelopeIcon,
  KeyIcon,
  MapPinIcon,
  UserIcon
} from '@heroicons/vue/24/outline'
import type { Component } from 'vue'

export interface Props {
  /** The codes of the scopes the step asks about, listed in the order given. */
  scopes: string[]
}

// The scopes OpenID Connect defines that a person consents to, each worded by the claims it requests.
// A Map, so that a code such as `constructor` is not found on an object's prototype.
const knownScopeIcons = new Map<string, Component>([
  ['profile', UserIcon],
  ['email', EnvelopeIcon],
  ['address', MapPinIcon],
  ['phone', DevicePhoneMobileIcon]
])
</script>

<script lang="ts" setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<Props>()

const { t } = useI18n()

// A code the flow does not translate, such as one a deployment defines, is shown as itself: the flow
// does not guess what it means.
const rows = computed(() =>
  props.scopes.map((code) => {
    const icon = knownScopeIcons.get(code)
    return icon === undefined
      ? { code, icon: KeyIcon, known: false }
      : {
          code,
          icon,
          known: true,
          name: t(`pages.consent.scopes.${code}.name`),
          description: t(`pages.consent.scopes.${code}.description`)
        }
  })
)
</script>

<template>
  <!-- Inset as the request box above, so that both columns of icons line up. Read, not ticked: the
       answer covers every row. -->
  <ul
    class="flex flex-col divide-y divide-gray-200 px-3"
    :aria-label="t('pages.consent.scopes_label')"
  >
    <li v-for="row in rows" :key="row.code" class="flex items-start gap-3 py-3">
      <component :is="row.icon" class="mt-0.5 size-5 shrink-0 text-gray-500" aria-hidden="true" />
      <span v-if="row.known" class="flex flex-col">
        <span class="font-semibold text-gray-900">{{ row.name }}</span>
        <span class="flow-small text-gray-500">{{ row.description }}</span>
      </span>
      <span v-else class="font-mono text-sm break-all text-gray-900">{{ row.code }}</span>
    </li>
  </ul>
</template>

<style scoped></style>
