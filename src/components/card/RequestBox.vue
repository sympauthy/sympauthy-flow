<script lang="ts" setup>
import { ShieldCheckIcon } from '@heroicons/vue/20/solid'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useSessionContext } from '@/stores/SessionContextStore'

interface Props {
  /** Words the request of the client the session's context names, which `{client}` places. */
  keypath: string
  /** Words the request where the context names no client: the client's id is never shown. */
  noClientKeypath: string
  /** The request's other placeholders, as text. */
  values?: Record<string, string>
}

withDefaults(defineProps<Props>(), {
  values: () => ({})
})

const { t } = useI18n()
const { clientName } = storeToRefs(useSessionContext())
</script>

<template>
  <!-- The request a client makes of the person, as a page asking them to answer it draws it. -->
  <div class="flex items-start gap-3 rounded-md bg-primary-subtle p-3 text-on-primary-subtle">
    <ShieldCheckIcon class="mt-0.5 size-5 shrink-0" />
    <i18n-t v-if="clientName" :keypath="keypath" tag="p">
      <template v-slot:client>
        <strong class="font-semibold">{{ clientName }}</strong>
      </template>
      <template v-for="(value, name) in values" v-slot:[name]>{{ value }}</template>
    </i18n-t>
    <p v-else>{{ t(noClientKeypath, values) }}</p>
  </div>
</template>

<style scoped></style>
