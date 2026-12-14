import { type MaybeRefOrGetter, onMounted, onUnmounted, ref, toValue, watch } from 'vue'
import { useRouter } from 'vue-router'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import {
  type ErrorApiResponse,
  getErrorMessage,
  makeErrorApiResponse
} from '@/client/ErrorApiResponse'
import type { FlowResource } from '@/client/model/FlowResource'
import type {
  PasskeyCreationOptionsResource,
  PasskeyRequestOptionsResource
} from '@/client/model/PasskeyOptionsResource'
import { useSubmission } from '@/utils/VueUtils'
import { useSubmitButtonFocus } from '@/utils/FocusUtils'

/** A passkey as the browser's `toJSON` serializes it, which the server reads as it is. */
export type PasskeyCredentialJSON = RegistrationResponseJSON | AuthenticationResponseJSON

/**
 * Why the browser handed the page no passkey:
 * - `closed`: the person closed the prompt, or it timed out, which WebAuthn does not tell apart;
 * - `already_registered`: the device already holds a passkey the options exclude, the account's;
 * - `stopped`: the page stopped the request itself;
 * - `failed`: anything else, a browser that cannot run a passkey included.
 */
export type PasskeyFailure = 'closed' | 'already_registered' | 'stopped' | 'failed'

export type PasskeyCeremonyResult =
  { credential: PasskeyCredentialJSON } | { failure: PasskeyFailure }

/**
 * Return why a ceremony failed with [error]. Only a creation can fail for a passkey already on the
 * device.
 */
function failureOf(error: unknown, creating: boolean): PasskeyFailure {
  if (error instanceof DOMException) {
    switch (error.name) {
      case 'NotAllowedError':
        return 'closed'
      case 'InvalidStateError':
        return creating ? 'already_registered' : 'failed'
      case 'AbortError':
        return 'stopped'
    }
  }
  return 'failed'
}

/**
 * Run [ceremony], whose options are parsed inside it: a browser that cannot read the server's JSON
 * fails it as a browser that cannot run a passkey does.
 */
async function runCeremony(
  ceremony: () => Promise<Credential | null>,
  creating: boolean
): Promise<PasskeyCeremonyResult> {
  try {
    const credential = await ceremony()
    if (credential === null) {
      return { failure: 'failed' }
    }
    return { credential: (credential as PublicKeyCredential).toJSON() }
  } catch (error) {
    return { failure: failureOf(error, creating) }
  }
}

/** Open the browser's prompt creating a passkey with the step's [options]. */
export function createPasskey(
  options: PasskeyCreationOptionsResource
): Promise<PasskeyCeremonyResult> {
  return runCeremony(
    () =>
      navigator.credentials.create({
        publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(
          options as unknown as PublicKeyCredentialCreationOptionsJSON
        )
      }),
    true
  )
}

/** Open the browser's prompt asking for a passkey with the step's [options]. */
export function getPasskey(options: PasskeyRequestOptionsResource): Promise<PasskeyCeremonyResult> {
  return runCeremony(
    () =>
      navigator.credentials.get({
        publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
          options as unknown as PublicKeyCredentialRequestOptionsJSON
        )
      }),
    false
  )
}

/**
 * Ask for a passkey with the step's [options] through the suggestions of the field whose
 * `autocomplete` names `webauthn`, until [signal] stops it. It fails at once where the browser
 * offers no such suggestions.
 */
export function getPasskeyFromSuggestions(
  options: PasskeyRequestOptionsResource,
  signal: AbortSignal
): Promise<PasskeyCeremonyResult> {
  return runCeremony(async () => {
    if ((await PublicKeyCredential.isConditionalMediationAvailable?.()) !== true) {
      return null
    }
    return navigator.credentials.get({
      mediation: 'conditional',
      publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
        options as unknown as PublicKeyCredentialRequestOptionsJSON
      ),
      signal
    })
  }, false)
}

/**
 * Why the last passkey of a page went nowhere: what the browser failed with, or `refused` by the
 * server. A request the page stopped itself is none.
 */
export type PasskeyPromptFailure = Exclude<PasskeyFailure, 'stopped'> | 'refused'

/**
 * A passkey the person hands the page through the browser, sent to the server with [send].
 *
 * `busy` is true from the moment the page waits on a passkey until the server answers it: from a
 * press opening the prompt, or from the browser handing the page a passkey picked in its
 * suggestions. It stays true once the answer moves the person on, as useSubmission's does. Nothing
 * the browser fails with is sent. `failure` says why the last passkey went nowhere, and
 * `errorMessage` what to show for a refusal, with the message the server answers, and for another
 * failure of the browser, with the flow's own; a closed prompt or a passkey already on the device
 * is the page's to word.
 *
 * `submitButton` is the template ref of the button opening the prompt, which gets back the focus
 * it lost while it waited.
 */
export function usePasskeyPrompt(
  send: (
    credential: PasskeyCredentialJSON
  ) => Promise<SuccessApiResponse<FlowResource> | ErrorApiResponse>
) {
  const router = useRouter()

  const waiting = ref(false)
  const { busy, moveOn } = useSubmission(router, waiting)
  const { submitButton, wrapSubmit, giveFocusBack } = useSubmitButtonFocus(busy)

  const failure = ref<PasskeyPromptFailure>()
  const errorMessage = ref<string>()

  /** Put the last failure away, as another way in is tried. */
  function clear() {
    failure.value = undefined
    errorMessage.value = undefined
  }

  /** Send [credential]; [pressed] says whether the button was, whose focus a refusal gives back. */
  async function sendPasskey(credential: PasskeyCredentialJSON, pressed: boolean) {
    const response = await send(credential)
    if (response instanceof SuccessApiResponse) {
      await moveOn(response.content.redirect_url)
    } else {
      failure.value = 'refused'
      errorMessage.value = getErrorMessage(response)
      if (pressed) {
        giveFocusBack()
      }
    }
  }

  /** Open the browser's prompt with [ceremony], as the page's button is pressed. */
  const press = wrapSubmit(async (ceremony: () => Promise<PasskeyCeremonyResult>) => {
    if (busy.value) {
      return
    }
    clear()
    waiting.value = true
    try {
      const result = await ceremony()
      if ('credential' in result) {
        await sendPasskey(result.credential, true)
      } else if (result.failure !== 'stopped') {
        failure.value = result.failure
        if (result.failure === 'failed') {
          errorMessage.value = getErrorMessage(makeErrorApiResponse('api.unknown'))
        }
        giveFocusBack()
      }
    } finally {
      waiting.value = false
    }
  })

  /** Send a passkey the browser handed the page with no press: one picked in its suggestions. */
  async function hand(credential: PasskeyCredentialJSON) {
    if (busy.value) {
      return
    }
    clear()
    waiting.value = true
    try {
      await sendPasskey(credential, false)
    } finally {
      waiting.value = false
    }
  }

  return { submitButton, busy, failure, errorMessage, press, hand, clear }
}

/**
 * Offer the passkeys the browser holds for the step's [options] in the suggestions of the field
 * whose `autocomplete` names `webauthn`, while the page is drawn and [idle].
 *
 * The browser runs one request for a passkey at a time, so the request is stopped as soon as the
 * page is not idle anymore, before the press that made it so opens a prompt of its own, and started
 * again once the page is back as it was. A passkey picked goes to [onPicked]. A request that fails
 * or is stopped shows nothing, and is not started again until the page is busy and back: one
 * started again on its own failure would fail again, as fast as it can.
 */
export function usePasskeySuggestions(
  options: MaybeRefOrGetter<PasskeyRequestOptionsResource | undefined>,
  idle: () => boolean,
  onPicked: (credential: PasskeyCredentialJSON) => void
) {
  // The request on its way, which stopping it aborts.
  let controller: AbortController | undefined

  function stop() {
    controller?.abort()
    controller = undefined
  }

  async function start(requestOptions: PasskeyRequestOptionsResource) {
    const current = new AbortController()
    controller = current
    const result = await getPasskeyFromSuggestions(requestOptions, current.signal)
    if (controller !== current) {
      return
    }
    controller = undefined
    if ('credential' in result) {
      onPicked(result.credential)
    }
  }

  // The field the browser fills is in the page once it is mounted.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })
  onUnmounted(() => {
    mounted.value = false
  })

  // Synchronous, so that a press stops the request before it opens a prompt of its own.
  watch(
    () => (mounted.value && idle() ? toValue(options) : undefined),
    (requestOptions) => {
      stop()
      if (requestOptions !== undefined) {
        void start(requestOptions)
      }
    },
    { flush: 'sync' }
  )
}
