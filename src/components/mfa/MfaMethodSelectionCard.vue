<script lang="ts" setup>
import { ChevronRightIcon, DevicePhoneMobileIcon } from '@heroicons/vue/20/solid'
import { SaButton } from '@sympauthy/design'
import { type Component, computed, ref } from 'vue'
import TitleContentCard from '@/components/card/TitleContentCard.vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { isClickInPlace, linkAttributes, moveOnFrom, redirectOrPush } from '@/utils/VueUtils'
import type { MfaMethodResource } from '@/client/model/MfaFlowResource'
import { isStringNotEmpty } from '@/utils/StringUtils'

interface Props {
  methods: MfaMethodResource[]
  /** Whether the person enrolls a method or is challenged with one, which words each row. */
  mfaKind: 'enrollment' | 'challenge'
  title: string
  description: string
  skipRedirectUrl?: string
  /** Set while a back of the page is on its way: nothing in the card can be used. */
  goingBack?: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  // Whether a skip is on its way, which no back may race.
  skipping: [skipping: boolean]
}>()

const { t, te } = useI18n()
const router = useRouter()

const card = ref<InstanceType<typeof TitleContentCard>>()
// Set once a skip is pressed: it loads another page, and stays set until then.
const isSkipping = ref(false)
const locked = computed(() => isSkipping.value || props.goingBack === true)

const methodIcons: Record<string, Component> = {
  totp: DevicePhoneMobileIcon
}

// A method the page does not know is named by its `method`, and says nothing of what it needs.
const rows = computed(() =>
  props.methods.map((method) => {
    const nameKey = `pages.mfa.methods.${method.method}.name`
    const lineKey = `pages.mfa.methods.${method.method}.${props.mfaKind}`
    return {
      method,
      icon: methodIcons[method.method],
      name: te(nameKey) ? t(nameKey) : method.method,
      line: te(lineKey) ? t(lineKey) : undefined
    }
  })
)

const onSelectMethod = async (event: MouseEvent, method: MfaMethodResource) => {
  // A link opened in another tab or window is a full page load, which the app does not take over.
  if (!isClickInPlace(event)) {
    return
  }
  event.preventDefault()
  if (locked.value) {
    return
  }
  await redirectOrPush(router, method.redirect_url)
}

const onSkip = async () => {
  if (props.skipRedirectUrl === undefined || locked.value) {
    return
  }
  isSkipping.value = true
  emit('skipping', true)
  let loadingAnotherPage = false
  try {
    loadingAnotherPage = await moveOnFrom(router, props.skipRedirectUrl)
  } finally {
    isSkipping.value = loadingAnotherPage
    emit('skipping', loadingAnotherPage)
  }
}

/** Put the focus on the card's title. */
function focusTitle() {
  card.value?.focusTitle()
}

defineExpose({ focusTitle })
</script>

<template>
  <title-content-card ref="card" size="default">
    <template v-slot:title>
      {{ title }}
    </template>

    <template v-slot:default>
      <p>
        {{ description }}
      </p>

      <!-- A row is a choice, which an outline button, reading as an action, would not say. -->
      <ul class="flex flex-col gap-3" role="list">
        <li v-for="row in rows" :key="row.method.method">
          <a
            v-bind="linkAttributes(row.method.redirect_url, locked)"
            class="sa-button-focus flex min-h-control w-full items-center gap-3 rounded-md border border-gray-200 px-4 py-3 transition-colors hover:border-primary hover:bg-primary-subtle"
            @click="onSelectMethod($event, row.method)"
          >
            <component
              :is="row.icon"
              v-if="row.icon"
              aria-hidden="true"
              class="size-5 shrink-0 text-primary"
            />
            <span class="flex min-w-0 flex-auto flex-col">
              <span class="font-semibold text-gray-900">{{ row.name }}</span>
              <span v-if="row.line" class="flow-small text-gray-500">{{ row.line }}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" class="size-5 shrink-0 text-gray-500" />
          </a>
        </li>
      </ul>

      <!-- A button rather than a link: skipping records on the session that the person skipped. -->
      <sa-button
        v-if="isStringNotEmpty(skipRedirectUrl)"
        class="self-center"
        :disabled="locked"
        :label="t('pages.mfa.skip')"
        type="button"
        variant="text"
        @click="onSkip"
      />
    </template>
  </title-content-card>
</template>

<style scoped></style>
