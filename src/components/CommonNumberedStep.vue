<script lang="ts" setup>
/**
 * A step of an ordered list of steps, `<ol role="list">`: its number, its title, and what it asks
 * for under it. Drawn by the flow until the design system ships it.
 */
interface Props {
  number: number
  title: string
}

defineProps<Props>()
</script>

<template>
  <li class="flex gap-3">
    <!-- The list says the step's place to a screen reader: the number is for the eye. -->
    <span
      aria-hidden="true"
      class="flow-label flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-on-primary-subtle"
    >
      {{ number }}
    </span>
    <div class="flex min-w-0 flex-auto flex-col gap-3">
      <h2 class="font-semibold text-gray-900">{{ title }}</h2>
      <slot />
    </div>
  </li>
</template>

<style scoped></style>
