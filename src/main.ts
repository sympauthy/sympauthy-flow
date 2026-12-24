import '@sympauthy/design/fonts.css'
import { fetchBrand } from '@sympauthy/design'
import { createApp } from 'vue'
import App from '@/App.vue'
import { i18n } from '@/i18n'
import { makeRouter } from '@/router'
import { createPinia } from 'pinia'
import { SignInApi, signInApiKey } from '@/client/api/SignInApi'
import { SignUpApi, signUpApiKey } from '@/client/api/SignUpApi'
import { ClaimFormService, claimFormServiceKey } from '@/services/ClaimFormService'
import { ClaimApi, claimApiKey } from '@/client/api/ClaimApi'
import { TimeZoneApi, timeZoneApiKey } from '@/client/api/TimeZoneApi'
import { LocaleApi, localeApiKey } from '@/client/api/LocaleApi'
import { ClaimsValidationApi, claimsValidationApiKey } from '@/client/api/ClaimsValidationApi'
import { ErrorApi, errorApiKey } from '@/client/api/ErrorApi'
import { MfaApi, mfaApiKey } from '@/client/api/MfaApi'
import { TotpApi, totpApiKey } from '@/client/api/TotpApi'
import { PasskeyApi, passkeyApiKey } from '@/client/api/PasskeyApi'
import { ConfirmApi, confirmApiKey } from '@/client/api/ConfirmApi'
import { ConsentApi, consentApiKey } from '@/client/api/ConsentApi'
import { ResetPasswordApi, resetPasswordApiKey } from '@/client/api/ResetPasswordApi'
import { brandKey, getBrandName } from '@/utils/BrandUtils'
import { ContextApi } from '@/client/api/ContextApi'
import { BackApi, backApiKey } from '@/client/api/BackApi'
import { SessionContextService } from '@/services/SessionContextService'

const pinia = createPinia()
const router = makeRouter(new SessionContextService(new ContextApi(pinia), pinia))

// The router starts its first navigation as it is installed, which loads the session's context
// while the brand is fetched below, rather than after it.
const app = createApp(App).use(router).use(i18n).use(pinia)

// Awaited so that a deployment's name is on the page from the first paint, rather than replacing SympAuthy's.
const brand = await fetchBrand()
document.title = getBrandName(brand)

app
  .provide(brandKey, brand)
  .provide(claimFormServiceKey, new ClaimFormService())
  .provide(signInApiKey, new SignInApi(pinia))
  .provide(signUpApiKey, new SignUpApi(pinia))
  .provide(claimApiKey, new ClaimApi(pinia))
  .provide(timeZoneApiKey, new TimeZoneApi(pinia))
  .provide(localeApiKey, new LocaleApi(pinia))
  .provide(claimsValidationApiKey, new ClaimsValidationApi(pinia))
  .provide(errorApiKey, new ErrorApi(pinia))
  .provide(mfaApiKey, new MfaApi(pinia))
  .provide(totpApiKey, new TotpApi(pinia))
  .provide(passkeyApiKey, new PasskeyApi(pinia))
  .provide(confirmApiKey, new ConfirmApi(pinia))
  .provide(consentApiKey, new ConsentApi(pinia))
  .provide(resetPasswordApiKey, new ResetPasswordApi(pinia))
  .provide(backApiKey, new BackApi(pinia))
  .mount('#app')
