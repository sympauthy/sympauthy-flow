import Ajv, { type JSONSchemaType } from 'ajv'
import { type ErrorResource, errorResourceSchema } from '@/client/model/ErrorResource'
import { ErrorApiResponse, makeErrorApiResponse } from '@/client/ErrorApiResponse'
import { getLocale, translateMessage } from '@/i18n'
import type { Pinia } from 'pinia'
import { useState } from '@/stores/StateStore'
import { useServerClock } from '@/stores/ServerClockStore'
import { SuccessApiResponse } from '@/client/SuccessApiResponse'

export interface QueryOptions {
  path: string
  /** The query of the request, ahead of the state a `GET` appends. */
  query?: URLSearchParams
  authenticated?: boolean
  /** The state authenticating the request, in place of the one in the page's address. */
  state?: string
  timeoutInMs?: number
}

export interface PostQueryOptions {
  body: any
}

export interface JsonQueryOptions<T> {
  schema: JSONSchemaType<T>
}

export class AbstractApi {
  private readonly ajv = new Ajv()
  private readonly state: (() => string) | undefined = undefined
  private readonly serverClock: ReturnType<typeof useServerClock>

  constructor(pinia: Pinia) {
    const stateStore = useState(pinia)
    this.state = stateStore.state
    this.serverClock = useServerClock(pinia)
  }

  async get<T>(
    options: QueryOptions & JsonQueryOptions<T>
  ): Promise<SuccessApiResponse<T> | ErrorApiResponse> {
    const response = await this.fetch('get', options)
    return this.parseResponseContent(response, options)
  }

  async post<T>(
    options: QueryOptions & PostQueryOptions & JsonQueryOptions<T>
  ): Promise<SuccessApiResponse<T> | ErrorApiResponse> {
    const response = await this.fetch('post', options, options)
    return this.parseResponseContent(response, options)
  }

  async patch<T>(
    options: QueryOptions & PostQueryOptions & JsonQueryOptions<T>
  ): Promise<SuccessApiResponse<T> | ErrorApiResponse> {
    const response = await this.fetch('patch', options, options)
    return this.parseResponseContent(response, options)
  }

  private async fetch(
    method: 'get' | 'put' | 'post' | 'patch' | 'delete',
    options: QueryOptions,
    postOptions?: PostQueryOptions
  ): Promise<Response | ErrorApiResponse> {
    const url = await this.getUrl(method, options)
    if (url instanceof ErrorApiResponse) {
      return url
    }

    const requestInit = await this.getRequestInit(method, options, postOptions)

    let response: Response
    try {
      response = await fetch(url, requestInit)
    } catch (error: any) {
      console.error(`Failed to fetch ${url}.`, error)
      return makeErrorApiResponse('api.unknown')
    }
    this.serverClock.record(response)
    return response
  }

  private async getUrl(method: string, options: QueryOptions): Promise<string | ErrorApiResponse> {
    const url = new URL(`${document.location.protocol}//${document.location.host}`)
    url.pathname = options.path
    options.query?.forEach((value, key) => url.searchParams.append(key, value))
    if (options.authenticated && method === 'get') {
      const state = await this.getState(options)
      if (state instanceof ErrorApiResponse) {
        return state
      }
      url.searchParams.append('state', state)
    }
    return url.toString()
  }

  /**
   * Return the state that must be appended to the url to authenticate this request to the authentication server.
   *
   * @private
   */
  private async getState(options: QueryOptions): Promise<string | ErrorApiResponse> {
    let state: string | undefined = options.state
    if (state === undefined && this.state !== undefined) {
      try {
        state = this?.state()
      } catch (e) {
        console.error('Failed to obtain state', e)
      }
    }
    if (state === undefined) {
      return new ErrorApiResponse('api.unknown', translateMessage('api.unknown'), undefined)
    }
    return state
  }

  private async getRequestInit(
    method: string,
    options: QueryOptions,
    postOptions?: PostQueryOptions
  ): Promise<RequestInit> {
    const init: RequestInit = {
      // fetch writes every other method in capitals itself, and sends PATCH as it is given.
      method: method === 'patch' ? 'PATCH' : method,
      headers: await this.makeHeaders(method, options, postOptions),
      credentials: 'omit'
    }
    if (options.timeoutInMs !== undefined) {
      // An aborted request is answered as one that failed, its body included.
      init.signal = AbortSignal.timeout(options.timeoutInMs)
    }
    if (postOptions?.body !== undefined) {
      init.body = JSON.stringify(postOptions.body)
    }
    return init
  }

  private async makeHeaders(
    method: string,
    options: QueryOptions,
    postOptions?: PostQueryOptions
  ): Promise<Headers> {
    const headers = new Headers()
    headers.set('Accept', 'application/json')
    // The server writes its own text in the language of the request: the one the pages draw in.
    headers.set('Accept-Language', getLocale())
    if (postOptions?.body !== undefined) {
      headers.set('Content-Type', 'application/json')
    }
    if (options.authenticated && method !== 'get') {
      const state = await this.getState(options)
      if (!(state instanceof ErrorApiResponse)) {
        headers.set('Authorization', `State ${state}`)
      }
    }
    return headers
  }

  async parseResponseContent<T>(
    response: Response | ErrorApiResponse,
    options: QueryOptions & JsonQueryOptions<T>
  ): Promise<SuccessApiResponse<T> | ErrorApiResponse> {
    if (response instanceof ErrorApiResponse) {
      return response
    }

    const okCheckResult = await this.checkResponseOk(response, options)
    if (okCheckResult !== undefined) {
      return okCheckResult
    }

    const contentTypeCheckResult = await this.checkContentType(
      response,
      options,
      'application/json'
    )
    if (contentTypeCheckResult !== undefined) {
      return contentTypeCheckResult
    }

    const content = await this.readJson(response, options)
    if (content instanceof ErrorApiResponse) {
      return content
    }
    if (options.schema) {
      const validate = this.ajv.compile(options.schema)
      if (!validate(content)) {
        console.error(
          'Server responded with content not expected schema while fetching path %o.',
          options.path,
          JSON.stringify(options.schema),
          JSON.stringify(content)
        )
        return makeErrorApiResponse('api.unknown')
      }
    }
    return new SuccessApiResponse(content as T)
  }

  async checkResponseOk(
    response: Response,
    options: QueryOptions
  ): Promise<ErrorApiResponse | undefined> {
    if (!response.ok) {
      return this.parseErrorResponseContent(response, options)
    }
  }

  async checkContentType(
    response: Response,
    options: QueryOptions,
    expectedContentType: string
  ): Promise<ErrorApiResponse | undefined> {
    const contentType = response.headers.get('Content-Type')
    if (!contentType || !contentType.includes(expectedContentType)) {
      console.error(
        `Server responded with unexpected content-type ${contentType} while fetching path ${options.path}.`
      )
      return this.makeUnknownError(response)
    }
  }

  private async parseErrorResponseContent(response: Response, options: QueryOptions) {
    const checkContentTypeResult = await this.checkContentType(
      response,
      options,
      'application/json'
    )
    if (checkContentTypeResult !== undefined) {
      return checkContentTypeResult
    }

    const content = await this.readJson(response, options)
    if (content instanceof ErrorApiResponse) {
      return content
    }
    console.error(
      `Server responded with status ${response.status} while fetching path ${options.path}: ${JSON.stringify(content)}`
    )
    return this.convertResponseToError(content, response)
  }

  /**
   * Read the body of [response] as JSON, or answer an error where it cannot be read: a body that is
   * not JSON, such as a gateway's page sent as JSON, or one cut short by the request's timeout.
   */
  private async readJson(response: Response, options: QueryOptions): Promise<unknown> {
    try {
      return await response.json()
    } catch (error) {
      console.error(
        `Server responded with status ${response.status} and a body that cannot be read as JSON while fetching path ${options.path}.`,
        error
      )
      return this.makeUnknownError(response)
    }
  }

  /** Return the unknown error, with the [response] it was answered for. */
  private makeUnknownError(response: Response): ErrorApiResponse {
    return new ErrorApiResponse(
      'api.unknown',
      translateMessage('api.unknown'),
      undefined,
      undefined,
      response
    )
  }

  private convertResponseToError(content: any, response: Response): ErrorApiResponse {
    if (this.ajv.validate(errorResourceSchema, content)) {
      const error = content as ErrorResource
      return new ErrorApiResponse(
        error.error_code,
        error.details || translateMessage('api.unknown'),
        error.description,
        error,
        response
      )
    } else {
      return this.makeUnknownError(response)
    }
  }
}
