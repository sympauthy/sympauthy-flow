import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPasskey, getPasskey, getPasskeyFromSuggestions } from '@/utils/PasskeyUtils'
import type {
  PasskeyCreationOptionsResource,
  PasskeyRequestOptionsResource
} from '@/client/model/PasskeyOptionsResource'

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
    vi.clearAllMocks()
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
})
