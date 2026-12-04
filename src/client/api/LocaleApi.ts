import { AbstractApi } from '@/client/AbstractApi'
import type { Pinia } from 'pinia'
import type { InjectionKey } from 'vue'
import { type LocaleResource, localeResourceSchema } from '@/client/model/LocaleResource'
import type { ErrorApiResponse } from '@/client/ErrorApiResponse'
import type { SuccessApiResponse } from '@/client/SuccessApiResponse'

export class LocaleApi extends AbstractApi {
  constructor(pinia: Pinia) {
    super(pinia)
  }

  /** Fetch the languages a person may pick for the `locale` claim [claim], ordered by tag. */
  async fetchLocales(
    claim: string
  ): Promise<SuccessApiResponse<Array<LocaleResource>> | ErrorApiResponse> {
    return this.get({
      authenticated: true,
      path: `/api/v1/flow/claims/${encodeURIComponent(claim)}/locales`,
      schema: {
        type: 'array',
        items: {
          ...localeResourceSchema
        }
      }
    })
  }
}

export const localeApiKey: InjectionKey<LocaleApi> = Symbol('LocaleApi')
