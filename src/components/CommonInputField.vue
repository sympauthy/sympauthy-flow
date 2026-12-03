<script lang="ts" setup>
import { SaSkeleton, SaField, SaInput, SaPasswordInput } from '@sympauthy/design'
import { useField } from 'vee-validate'
import { computed, inject, ref } from 'vue'
import { checkedOnLeaveKey } from '@/utils/FormUtils'

interface Props {
  name: string
  label: string | undefined
  type: 'text' | 'password' | 'date' | 'tel'
  autocomplete?: string
  errorMessage?: string
  /** A line under the field, for what its label does not say. */
  hint?: string
  disabled?: boolean
  loading?: boolean
  /** Draws a value the person reads, keeps in the form and cannot change, marked with a lock. */
  locked?: boolean
  /** Draws a password with show and hide, for a password the person is not asked to type twice. */
  revealable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  loading: false,
  locked: false,
  revealable: false
})

// On a form checking its fields as the person leaves them, the form checks a field as it is typed
// into only while it shows an error, which `useFormErrors` does.
const checkedOnLeave = inject(checkedOnLeaveKey, undefined)

const {
  value,
  errorMessage: validationErrorMessage,
  handleBlur
} = useField<string>(() => props.name, undefined, {
  validateOnValueUpdate: checkedOnLeave === undefined
})

const error = computed(() => props.errorMessage ?? validationErrorMessage.value)

const control = ref<HTMLElement>()

function onFocusOut(event: FocusEvent) {
  // Moving to the password's own "Show password" is not leaving the field.
  if (control.value?.contains(event.relatedTarget as Node | null)) {
    return
  }
  if (checkedOnLeave) {
    checkedOnLeave.afterPress(() => handleBlur(event, true))
  } else {
    handleBlur(event)
  }
}

function onMouseDown(event: MouseEvent) {
  // A press on "Show password" leaves the focus in the password. Safari focuses no button it
  // presses, which would otherwise take the focus out of the field, as leaving it does.
  if (checkedOnLeave && (event.target as Element).closest('button')) {
    event.preventDefault()
  }
}
</script>

<template>
  <sa-field :error="error" :for="name" :hint="hint" :label="label ?? ''">
    <div v-if="!loading" ref="control" @focusout="onFocusOut" @mousedown="onMouseDown">
      <sa-password-input
        v-if="revealable"
        :id="name"
        v-model="value"
        :autocomplete="autocomplete"
        :disabled="disabled"
        :invalid="error !== undefined"
        :name="name"
      />
      <sa-input
        v-else
        :id="name"
        v-model="value"
        :autocomplete="autocomplete"
        :disabled="disabled"
        :invalid="error !== undefined"
        :locked="locked"
        :name="name"
        :type="type"
      />
    </div>
    <div v-else class="sa-control flex flex-col justify-center">
      <sa-skeleton class="h-4 max-w-[40%]" />
    </div>
    <template v-if="$slots.requirements" #requirements>
      <slot name="requirements" />
    </template>
  </sa-field>
</template>
