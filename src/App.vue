<script lang="ts" setup>
import { ref } from 'vue'
import { RouterView, useRouter } from 'vue-router'

const router = useRouter()

// Each page the router shows is drawn anew, loading its step, even where it is drawn by the same
// component as the page before, or is the page on screen shown again where the session stands.
const visit = ref(0)
router.afterEach((_to, _from, failure) => {
  if (!failure) {
    visit.value++
  }
})
</script>

<template>
  <RouterView v-slot="{ Component }">
    <component :is="Component" :key="visit" />
  </RouterView>
</template>
