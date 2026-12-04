<script lang="ts" setup>
import { SaSkeleton } from '@sympauthy/design'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import QRCode from 'qrcode'

interface Props {
  uri: string
}

const props = defineProps<Props>()

const { t } = useI18n()

const qrDataUrl = ref<string | undefined>(undefined)

const generateQrCode = async (uri: string) => {
  if (!uri) {
    return
  }
  try {
    const dataUrl = await QRCode.toDataURL(uri)
    // A code generated for an earlier uri, which finished last, would show another key.
    if (uri === props.uri) {
      qrDataUrl.value = dataUrl
    }
  } catch (e) {
    console.error('Failed to generate QR code', e)
  }
}

watch(() => props.uri, generateQrCode, { immediate: true })
</script>

<template>
  <div class="flex justify-center">
    <img
      v-if="qrDataUrl"
      :src="qrDataUrl"
      :alt="t('pages.totp_enroll.qr_code')"
      class="size-52 rounded-md border border-gray-200 bg-white p-2"
    />
    <sa-skeleton v-else class="size-52" />
  </div>
</template>

<style scoped></style>
