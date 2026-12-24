import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, defineComponent, effectScope, type EffectScope } from 'vue'
import {
  createPasskey,
  getPasskey,
  getPasskeyFromSuggestions,
  type PasskeyCredentialJSON,
  usePasskeyPrompt,
  usePasskeySuggestions
} from '@/utils/PasskeyUtils'
import { ErrorApiResponse, makeErrorApiResponse } from '@/client/ErrorApiResponse'
import { translateMessage } from '@/i18n'
import type {
  PasskeyCreationOptionsResource,
  PasskeyRequestOptionsResource
} from '@/client/model/PasskeyOptionsResource'

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ currentRoute: { value: { fullPath: '/sign-in?state=abc' } } })
}))

// Mounts components without a DOM: the suggestions start as their page is mounted.
const { createApp } = createRenderer<object, object>({
  patchProp: () => {},
  insert: () => {},
  remove: () => {},
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText: () => {},
  setElementText: () => {},
  parentNode: () => null,
  nextSibling: () => null
})

const requestOptions: PasskeyRequestOptionsResource = { challenge: 'Y2hhbGxlbmdl' }
const creationOptions: PasskeyCreationOptionsResource = {
  challenge: 'Y2hhbGxlbmdl',
  user: { id: 'dXNlcg', name: 'alice@example.com' }
}

const credentialJson = { id: 'Y3JlZA', rawId: 'Y3JlZA', type: 'public-key', response: {} }

describe('passkey ceremonies', () => {
  const credentials = { get: vi.fn(), create: vi.fn() }
  const publicKeyCredential = {
    parseRequestOptionsFromJSON: vi.fn((options: unknown) => ({ parsed: options })),
    parseCreationOptionsFromJSON: vi.fn((options: unknown) => ({ parsed: options })),
    isConditionalMediationAvailable: vi.fn(async () => true)
  }

  beforeEach(() => {
    vi.stubGlobal('navigator', { credentials })
    vi.stubGlobal('PublicKeyCredential', publicKeyCredential)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetAllMocks()
  })

  it('hands the server the passkey the browser answered, as its toJSON serializes it', async () => {
    credentials.get.mockResolvedValue({ toJSON: () => credentialJson })
    expect(await getPasskey(requestOptions)).toEqual({ credential: credentialJson })
    expect(credentials.get).toHaveBeenCalledWith({ publicKey: { parsed: requestOptions } })
  })

  it('hands the browser the options untouched', async () => {
    credentials.create.mockResolvedValue({ toJSON: () => credentialJson })
    expect(await createPasskey(creationOptions)).toEqual({ credential: credentialJson })
    expect(publicKeyCredential.parseCreationOptionsFromJSON).toHaveBeenCalledWith(creationOptions)
  })

  it('says a closed or timed out prompt was closed', async () => {
    credentials.get.mockRejectedValue(new DOMException('closed', 'NotAllowedError'))
    expect(await getPasskey(requestOptions)).toEqual({ failure: 'closed' })
  })

  it('says a passkey already on the device is, when creating one', async () => {
    credentials.create.mockRejectedValue(new DOMException('excluded', 'InvalidStateError'))
    expect(await createPasskey(creationOptions)).toEqual({ failure: 'already_registered' })
  })

  it('fails an invalid state when asking for a passkey', async () => {
    credentials.get.mockRejectedValue(new DOMException('state', 'InvalidStateError'))
    expect(await getPasskey(requestOptions)).toEqual({ failure: 'failed' })
  })

  it('fails a browser that cannot read the options', async () => {
    vi.stubGlobal('PublicKeyCredential', {})
    expect(await getPasskey(requestOptions)).toEqual({ failure: 'failed' })
    expect(credentials.get).not.toHaveBeenCalled()
  })

  it('fails a browser without WebAuthn', async () => {
    vi.stubGlobal('PublicKeyCredential', undefined)
    expect(await createPasskey(creationOptions)).toEqual({ failure: 'failed' })
  })

  it('fails a passkey the browser cannot serialize', async () => {
    credentials.get.mockResolvedValue({})
    expect(await getPasskey(requestOptions)).toEqual({ failure: 'failed' })
  })

  it('asks through the suggestions until stopped', async () => {
    const controller = new AbortController()
    credentials.get.mockImplementation(
      ({ signal }: { signal: AbortSignal }) =>
        new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
    )
    const result = getPasskeyFromSuggestions(requestOptions, controller.signal)
    await vi.waitFor(() => expect(credentials.get).toHaveBeenCalled())
    expect(credentials.get.mock.calls[0]![0]).toMatchObject({ mediation: 'conditional' })

    controller.abort()
    expect(await result).toEqual({ failure: 'stopped' })
  })

  it('asks nothing through the suggestions where the browser offers none', async () => {
    publicKeyCredential.isConditionalMediationAvailable.mockResolvedValue(false)
    const result = await getPasskeyFromSuggestions(requestOptions, new AbortController().signal)
    expect(result).toEqual({ failure: 'failed' })
    expect(credentials.get).not.toHaveBeenCalled()
  })

  describe('usePasskeySuggestions', () => {
    let now = 0

    beforeEach(() => {
      now = 0
      vi.spyOn(Date, 'now').mockImplementation(() => now)
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    /** Answer each request with what [answer] returns, until stopped. */
    function answerRequests(answer: () => Promise<unknown>) {
      credentials.get.mockImplementation(({ signal }: { signal: AbortSignal }) =>
        Promise.race([
          answer(),
          new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
        ])
      )
    }

    function mount(onPicked: (credential: PasskeyCredentialJSON) => void = () => {}) {
      const app = createApp(
        defineComponent({
          setup() {
            usePasskeySuggestions(requestOptions, () => true, onPicked)
            return () => null
          }
        })
      )
      app.mount({})
      return app
    }

    it('stops the request as the page is left', async () => {
      answerRequests(() => new Promise(() => {}))
      const app = mount()
      await vi.waitFor(() => expect(credentials.get).toHaveBeenCalledOnce())
      const signal = (credentials.get.mock.calls[0]![0] as { signal: AbortSignal }).signal

      app.unmount()

      expect(signal.aborted).toBe(true)
    })

    it('hands over a passkey picked in the suggestions', async () => {
      answerRequests(async () => ({ toJSON: () => credentialJson }))
      const onPicked = vi.fn()
      const app = mount(onPicked)

      await vi.waitFor(() => expect(onPicked).toHaveBeenCalledExactlyOnceWith(credentialJson))
      app.unmount()
    })

    it('starts the request again once the person closed its prompt', async () => {
      let close: () => void = () => {}
      answerRequests(
        () =>
          new Promise((_, reject) => {
            close = () => reject(new DOMException('closed', 'NotAllowedError'))
          })
      )
      const app = mount()
      await vi.waitFor(() => expect(credentials.get).toHaveBeenCalledOnce())

      now = 5000
      close()

      await vi.waitFor(() => expect(credentials.get).toHaveBeenCalledTimes(2))
      app.unmount()
    })

    it('does not start again a request the browser closes as soon as it starts', async () => {
      answerRequests(async () => {
        throw new DOMException('closed', 'NotAllowedError')
      })
      const app = mount()
      await vi.waitFor(() => expect(credentials.get).toHaveBeenCalledOnce())

      await new Promise((resolve) => setTimeout(resolve, 10))

      expect(credentials.get).toHaveBeenCalledOnce()
      app.unmount()
    })
  })
})

describe('usePasskeyPrompt', () => {
  let scope: EffectScope

  // The field a passkey is picked in, and the page's body.
  class FakeElement {
    focus = vi.fn()
  }
  const body = new FakeElement()

  beforeEach(() => {
    vi.stubGlobal('HTMLElement', FakeElement)
    vi.stubGlobal('document', { activeElement: body, body })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    scope = effectScope()
  })

  afterEach(() => {
    scope.stop()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function setUp(send: () => Promise<unknown>) {
    return scope.run(() => usePasskeyPrompt(send as never))!
  }

  it('refuses a passkey whose answer cannot be read with the unknown error', async () => {
    // The client answers a body that cannot be read as JSON with the unknown error.
    const prompt = setUp(async () => makeErrorApiResponse('api.unknown'))

    await prompt.press(async () => ({ credential: credentialJson as never }))

    expect(prompt.failure.value).toBe('refused')
    expect(prompt.errorMessage.value).toBe(translateMessage('api.unknown'))
    expect(prompt.busy.value).toBe(false)
  })

  it('refuses a passkey picked in the suggestions whose answer cannot be read', async () => {
    const prompt = setUp(async () => makeErrorApiResponse('api.unknown'))

    await prompt.hand(credentialJson as never)

    expect(prompt.failure.value).toBe('refused')
    expect(prompt.busy.value).toBe(false)
  })

  it('gives the focus back to the field a refused passkey was picked in', async () => {
    const field = new FakeElement()
    vi.stubGlobal('document', { activeElement: field, body })
    const prompt = setUp(async () => {
      // The field is disabled while the passkey is on its way, and loses the focus.
      vi.stubGlobal('document', { activeElement: body, body })
      return new ErrorApiResponse('flow.passkey.sign_in.invalid', 'details', 'Not this one.')
    })

    await prompt.hand(credentialJson as never)

    expect(prompt.failure.value).toBe('refused')
    expect(prompt.errorMessage.value).toBe('Not this one.')
    expect(field.focus).toHaveBeenCalledOnce()
  })
})
