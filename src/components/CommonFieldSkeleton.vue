<script lang="ts" setup>
import { SaSkeleton } from '@sympauthy/design'
</script>

<template>
  <!-- In place of a field's control while it loads, as tall as the control so nothing moves. -->
  <div class="sa-control flex flex-col justify-center">
    <sa-skeleton class="h-4 max-w-[40%]" />
  </div>
</template>
