<script lang="ts" setup>
import { SaAlert, SaCard, SaLoadingState } from '@sympauthy/design'
import { ref } from 'vue'
import { isFocusLost } from '@/utils/FocusUtils'

interface Props {
  size?: 'default' | 'large'
  loading?: boolean
  error?: string
}

withDefaults(defineProps<Props>(), {
  size: 'default',
  loading: false
})

const title = ref<HTMLElement>()

/**
 * Put the focus on the card's title, the screen's name, so that a screen reader says where the
 * person arrived and Tab goes on from it.
 */
function focusTitle() {
  title.value?.focus()
}

/**
 * Return whether the focus is still where the page put it as it opened: on the card's title, or on
 * no element at all.
 */
function isFocusOnTitleOrLost(): boolean {
  return isFocusLost(title.value)
}

defineExpose({ focusTitle, isFocusOnTitleOrLost })
</script>

<template>
  <sa-card class="flow-body w-full" :class="size === 'large' ? 'max-w-card-large' : 'max-w-card'">
    <div class="flex flex-col gap-4">
      <div v-if="$slots['title']" class="flex flex-col gap-1 text-center">
        <!-- Focused from script alone, and draws no ring: it is no control. -->
        <h1 ref="title" class="flow-title text-gray-900 outline-none" tabindex="-1">
          <slot name="title"></slot>
        </h1>
        <p v-if="$slots['subtitle'] && !loading && !error" class="text-gray-500">
          <slot name="subtitle"></slot>
        </p>
      </div>
      <sa-alert v-if="error">{{ error }}</sa-alert>
      <sa-loading-state v-else-if="loading" size="lg" />
      <slot v-else name="default"></slot>
    </div>
  </sa-card>
</template>
