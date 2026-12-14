import {
  type MaybeRefOrGetter,
  nextTick,
  onMounted,
  onScopeDispose,
  ref,
  toValue,
  watch
} from 'vue'
import { useRouter } from 'vue-router'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'
import {
  type ErrorApiResponse,
  getErrorMessage,
  makeErrorApiResponse
} from '@/client/ErrorApiResponse'
import type { FlowResource } from '@/client/model/FlowResource'
import type { FlowStepResource } from '@/client/model/FlowStepResource'
import type {
  PasskeyCreationOptionsResource,
  PasskeyRequestOptionsResource
} from '@/client/model/PasskeyOptionsResource'
import { useSubmission } from '@/utils/VueUtils'
import { isFocusLost, useSubmitButtonFocus } from '@/utils/FocusUtils'
import { useStepLoad } from '@/utils/StepUtils'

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
 * Return whether the browser can run a passkey as the pages do: read the server's options in
 * WebAuthn's JSON, and write the passkey it answers in it.
 */
export function canUsePasskey(): boolean {
  return (
    typeof PublicKeyCredential !== 'undefined' &&
    typeof PublicKeyCredential.parseCreationOptionsFromJSON === 'function' &&
    typeof PublicKeyCredential.parseRequestOptionsFromJSON === 'function' &&
    typeof PublicKeyCredential.prototype?.toJSON === 'function'
  )
}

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

  /**
   * Record why the passkey went nowhere, with [message] for a refusal. [pressed] says whether the
   * button was, whose focus it gives back.
   */
  function fail(value: PasskeyPromptFailure, pressed: boolean, message?: string) {
    failure.value = value
    errorMessage.value =
      value === 'failed' ? getErrorMessage(makeErrorApiResponse('api.unknown')) : message
    if (pressed) {
      giveFocusBack()
    }
  }

  /** Send [credential], and return whether the server took it. */
  async function sendPasskey(credential: PasskeyCredentialJSON, pressed: boolean) {
    let response: SuccessApiResponse<FlowResource> | ErrorApiResponse
    try {
      response = await send(credential)
    } catch (error) {
      // An answer the page cannot read, such as a gateway's page sent as JSON.
      console.error('Failed to send the passkey.', error)
      fail('failed', pressed)
      return false
    }
    if (response instanceof SuccessApiResponse) {
      await moveOn(response.content.redirect_url)
      return true
    }
    fail('refused', pressed, getErrorMessage(response))
    return false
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
        fail(result.failure, true)
      }
    } finally {
      waiting.value = false
    }
  })

  /**
   * Send a passkey the browser handed the page with no press: one picked in its suggestions. The
   * field it was picked in is disabled while it is on its way, and gets the focus back if it goes
   * nowhere.
   */
  async function hand(credential: PasskeyCredentialJSON) {
    if (busy.value) {
      return
    }
    const field = document.activeElement
    clear()
    waiting.value = true
    let taken = false
    try {
      taken = await sendPasskey(credential, false)
    } finally {
      waiting.value = false
    }
    if (!taken && field instanceof HTMLElement && field !== document.body) {
      await nextTick()
      if (isFocusLost()) {
        field.focus()
      }
    }
  }

  return { submitButton, busy, failure, errorMessage, press, hand, clear }
}

/**
 * How long a request behind the suggestions must have run for its closing to be the person's: one
 * the browser closes at once would close again as fast as it is started.
 */
const SUGGESTIONS_CLOSED_BY_PERSON_AFTER_MS = 1000

/**
 * Offer the passkeys the browser holds for the step's [options] in the suggestions of the field
 * whose `autocomplete` names `webauthn`, while the page is drawn and [idle].
 *
 * The browser runs one request for a passkey at a time, so the request is stopped as soon as the
 * page is not idle anymore, before the press that made it so opens a prompt of its own, and as the
 * page is left; it is started again once the page is back as it was. A passkey picked goes to
 * [onPicked]. A prompt the person closed starts it again at once. A request that fails, or that the
 * browser closes as soon as it starts, shows nothing, and is not started again until the page is
 * busy and back: one started again on its own failure would fail again, as fast as it can.
 */
export function usePasskeySuggestions(
  options: MaybeRefOrGetter<PasskeyRequestOptionsResource | null | undefined>,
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
    const startedAt = Date.now()
    const result = await getPasskeyFromSuggestions(requestOptions, current.signal)
    if (controller !== current) {
      return
    }
    controller = undefined
    if ('credential' in result) {
      onPicked(result.credential)
    } else if (
      result.failure === 'closed' &&
      Date.now() - startedAt >= SUGGESTIONS_CLOSED_BY_PERSON_AFTER_MS
    ) {
      void start(requestOptions)
    }
  }

  // The field the browser fills is in the page once it is mounted.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })
  // As the page is left: its watchers are stopped before it is unmounted, this one included.
  onScopeDispose(stop)

  // Synchronous, so that a press stops the request before it opens a prompt of its own.
  watch(
    () => (mounted.value && idle() ? toValue(options) : undefined),
    (requestOptions) => {
      stop()
      if (requestOptions) {
        void start(requestOptions)
      }
    },
    { flush: 'sync' }
  )
}

/**
 * The step of a passkey page, an enrollment or a challenge, which [fetchStep] loads: its options,
 * which [ceremony] hands the browser as the page's button is pressed, and the passkey it answers,
 * which [send] sends.
 *
 * `options` is set once the step is loaded, which a redirect never is; a step carrying none fails
 * the load. `start` opens the prompt; the rest is what useStepLoad and usePasskeyPrompt return.
 */
export function usePasskeyStep<O, T extends FlowStepResource & { passkey?: O | null }>(
  fetchStep: () => Promise<SuccessApiResponse<T> | ErrorApiResponse>,
  ceremony: (options: O) => Promise<PasskeyCeremonyResult>,
  send: (
    credential: PasskeyCredentialJSON
  ) => Promise<SuccessApiResponse<FlowResource> | ErrorApiResponse>
) {
  const options = ref<O>()

  const { submitButton, busy, failure, errorMessage, press } = usePasskeyPrompt(send)

  const {
    isLoading,
    errorMessage: fetchErrorMessage,
    cancelUrl,
    back
  } = useStepLoad(
    fetchStep,
    ({ passkey }) => {
      // The schema lets it through as null.
      if (passkey) {
        options.value = passkey
      } else {
        fetchErrorMessage.value = getErrorMessage(makeErrorApiResponse('api.unknown'))
      }
    },
    { busy }
  )

  // The prompt opens on a press only, never as the page loads: Safari creates a passkey from a tap,
  // and a prompt opening by itself as the page arrives surprises.
  async function start() {
    if (options.value === undefined) {
      return
    }
    const stepOptions = options.value as O
    await press(() => ceremony(stepOptions))
  }

  return {
    options,
    isLoading,
    fetchErrorMessage,
    cancelUrl,
    back,
    submitButton,
    busy,
    failure,
    errorMessage,
    start
  }
}
