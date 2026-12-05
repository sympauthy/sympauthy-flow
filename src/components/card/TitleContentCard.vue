<script lang="ts" setup>
import { SaAlert, SaCard, SaLoadingState } from '@sympauthy/design'
import { computed, inject, ref } from 'vue'
import { isFocusLost } from '@/utils/FocusUtils'
import { backKey } from '@/utils/BackUtils'
import BackButton from '@/components/card/BackButton.vue'

interface Props {
  size?: 'default' | 'large'
  loading?: boolean
  error?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 'default',
  loading: false
})

// The page's way back, which BasePage provides: drawn once the step is, where it carries one.
const back = inject(backKey, undefined)
const showsBack = computed(() => back?.offered === true && !props.loading && !props.error)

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
      <!-- Hugs the card's corner, 8px from its edges at every width, and the title 12px closer. -->
      <div v-if="back && showsBack" class="-mt-2 -mb-3 -ms-2 flex sm:-mt-4 sm:-ms-4">
        <back-button :disabled="back.disabled" :going-back="back.goingBack" @press="back.press()" />
      </div>
      <div v-if="$slots['title']" class="flex flex-col gap-1 text-center">
        <!-- Focused from script alone, and draws no ring: it is no control. -->
        <h1 ref="title" class="flow-title text-gray-900 outline-none" tabindex="-1">
          <slot name="title"></slot>
        </h1>
        <p v-if="$slots['subtitle'] && !loading && !error" class="text-gray-500">
          <slot name="subtitle"></slot>
        </p>
      </div>
      <!-- At the top of the card body on every page, whatever the page's own failures show with. -->
      <sa-alert v-if="back && showsBack && back.errorMessage">{{ back.errorMessage }}</sa-alert>
      <sa-alert v-if="error">{{ error }}</sa-alert>
      <sa-loading-state v-else-if="loading" size="lg" />
      <!-- Nothing in the card body can be used while a back is on its way, Enter in a field included. -->
      <div v-else class="contents" :inert="back?.goingBack || undefined">
        <slot name="default"></slot>
      </div>
    </div>
  </sa-card>
</template>
