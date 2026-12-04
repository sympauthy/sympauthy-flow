<script lang="ts" setup>
import { SaSkeleton } from '@sympauthy/design'
import { onMounted, ref, watch } from 'vue'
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
    qrDataUrl.value = await QRCode.toDataURL(uri)
  } catch (e) {
    console.error('Failed to generate QR code', e)
  }
}

onMounted(() => generateQrCode(props.uri))

watch(
  () => props.uri,
  (newUri) => generateQrCode(newUri)
)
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
