<script lang="ts" setup>
import { CheckIcon, ClipboardIcon } from '@heroicons/vue/20/solid'
import { SaButton } from '@sympauthy/design'
import { type ComponentPublicInstance, computed, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatTotpKey } from '@/utils/TotpUtils'

interface Props {
  secret: string
}

const props = defineProps<Props>()

const { t } = useI18n()

const copyButton = ref<ComponentPublicInstance>()
const copied = ref(false)
let copiedTimeout: number | undefined = undefined

const groupedSecret = computed(() => formatTotpKey(props.secret))

const copyIcon = computed(() => (copied.value ? CheckIcon : ClipboardIcon))
const copyLabel = computed(() =>
  copied.value ? t('pages.totp_enroll.copied') : t('pages.totp_enroll.copy')
)

const onCopy = async () => {
  try {
    // Without the spaces it is drawn with, which an authenticator may refuse.
    await navigator.clipboard.writeText(props.secret.replace(/\s/g, ''))
    copied.value = true
    clearTimeout(copiedTimeout)
    copiedTimeout = window.setTimeout(() => (copied.value = false), 2000)
  } catch (e) {
    console.error('Failed to copy the key', e)
  }
}

onUnmounted(() => clearTimeout(copiedTimeout))

/** Put the focus on "Copy". */
function focusCopy() {
  ;(copyButton.value?.$el as HTMLElement | undefined)?.focus()
}

defineExpose({ focusCopy })
</script>

<template>
  <div class="flex items-center gap-2">
    <!-- Wraps between its groups rather than being cut. -->
    <code
      class="min-w-0 flex-auto rounded-md bg-gray-100 px-3 py-2 font-mono text-sm break-words"
      >{{ groupedSecret }}</code
    >
    <sa-button
      ref="copyButton"
      variant="outline"
      :icon="copyIcon"
      :label="copyLabel"
      class="shrink-0"
      type="button"
      @click="onCopy"
    />
  </div>
</template>

<style scoped></style>
