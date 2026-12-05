<script lang="ts" setup>
import { ChevronLeftIcon } from '@heroicons/vue/16/solid'
import { SaSpinner } from '@sympauthy/design'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * The way back to the step before, at the top-left of a flow card: the design system's BackButton,
 * which only the flow draws, so the package does not ship it.
 */
interface Props {
  /** Set while a back of the page is on its way, whatever sent it. */
  goingBack?: boolean
  /** Set while another request of the page is on its way. */
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  goingBack: false,
  disabled: false
})

const emit = defineEmits<{ press: [] }>()

const { t } = useI18n()

const stateClasses = computed(() => {
  if (props.goingBack) {
    return 'cursor-wait text-gray-700'
  }
  if (props.disabled) {
    return 'cursor-not-allowed text-on-disabled'
  }
  return 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
})

// Never `disabled`: Back keeps the focus and its place in the keyboard's order while the page waits,
// and a press does nothing.
function onClick() {
  if (!props.goingBack && !props.disabled) {
    emit('press')
  }
}
</script>

<template>
  <button
    :aria-busy="goingBack || undefined"
    :aria-disabled="(!goingBack && disabled) || undefined"
    :class="stateClasses"
    class="flow-label sa-button-focus flex min-h-control min-w-control items-center gap-1.5 rounded-md ps-1.5 pe-2.5 transition-colors"
    type="button"
    @click="onClick"
  >
    <!-- Carries no words of its own, as Button's: Back is named once, by its word. -->
    <sa-spinner v-if="goingBack" class="text-primary" size="sm" />
    <ChevronLeftIcon v-else aria-hidden="true" class="size-4 shrink-0" />
    <span>{{
      goingBack ? t('components.back_button.going_back') : t('components.back_button.back')
    }}</span>
  </button>
</template>
