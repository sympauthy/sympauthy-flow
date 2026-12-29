# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

sympauthy-flow is a Vue 3 SPA implementing an OAuth2-compatible authentication flow (sign-in, sign-up, claim collection/validation, MFA/TOTP). It serves as the frontend for the sympauthy identity provider.

**`docs/` is the authority** (start at [`docs/index.md`](docs/index.md)), and it is in two halves:
[`docs/design/`](docs/design/index.md) describes each part of the flow, and
[`docs/standards/`](docs/standards/index.md) holds the rules a change is held to. Read the document
governing a change before the code it governs, and put a new design decision there before or
alongside its code. `docs/release-notes/` is neither half: a version's notes, written by a person
and by the release (the server's
[releasing](https://github.com/sympauthy/sympauthy/blob/main/docs/design/releasing.md)).
The standards are symlinked into `.claude/rules/`, each loaded when a file it governs is read, so a
rule one of them states is not restated here.

## Commands

```bash
# Use nvm to activate the correct Node.js version:
source ~/.nvm/nvm.sh && nvm use

# Development server (proxies /api and /branding to localhost:8080)
npm run dev

# Production build (runs type-check + vite build in parallel)
npm run build

# Type checking only
npm run type-check

# Lint (ESLint with auto-fix)
npm run lint

# Format (Prettier)
npm run format

# Unit tests (Vitest, in watch mode; `npx vitest run` runs them once)
npm run test:unit
```

Unit tests sit beside the code they test, in `__tests__/` directories named `*.spec.ts`, and run through the app's Vite config (`vitest.config.ts` merges it), so `@` and the i18n messages work in them.

## Architecture

### Stack

- **Vue 3** (Composition API, `<script setup>`) + **TypeScript 6**
- **Vite 7** with `@vitejs/plugin-vue`, `@tailwindcss/vite`, `@intlify/unplugin-vue-i18n`
- **Pinia** for state management, **Vue Router 5**, **Vue-i18n**
- **Tailwind CSS v4**, themed by **`@sympauthy/design`** (see Design system below)
- **Yup** + **Vee-Validate** for form validation, **AJV** for API response schema validation

### Dependency Injection

Services are not imported directly by components. Instead, all API clients and services are instantiated in `src/main.ts` and registered via Vue's `provide()`. Components access them with `injectRequired()` from `src/utils/VueUtils.ts`, which wraps `inject()` with a non-null assertion.

### API Client Layer (`src/client/`)

- `AbstractApi` is the base class handling fetch, headers, and AJV schema validation on responses.
- API responses are a union type: `SuccessApiResponse<T> | ErrorApiResponse`, told apart with `instanceof`. A request that cannot reach the server, or whose body cannot be read, such as a gateway's page sent as JSON, answers an `ErrorApiResponse` rather than rejecting, so the page shows it as any other error.
- OAuth state is managed by `StateStore` — GET requests append state as a query param, POST requests send it as `Authorization: State <state>` header.
- All endpoints live under `/api/v1/flow/*`.
- Every call carries `Accept-Language` set to the language the pages draw in, so the server's text matches the page.

### Session context

Before a page reached with a state is drawn, the router's `beforeEach` guard has `SessionContextService` load `GET /api/v1/flow/context` once per session. It puts the context's `client` in the `useSessionContext` store, which every place naming the application reads (steps carry no `client`), and draws the pages in the first of the context's `ui_locales`, then of the browser's languages, that `src/locales/` translates (RFC 4647 lookup, in `LocaleUtils`), falling back to English. A context that cannot be loaded, or does not answer within a few seconds, counts as an empty one, and is tried again on the next page. In a browser that cannot use a passkey, it also sends `PATCH /api/v1/flow/context` with `{"passkey": false}` once per session, waited for the same way, so that the server offers no passkey ([passkeys](docs/design/passkeys.md#what-the-server-decides)). vue-i18n runs without its legacy API (`legacy: false`, as the unplugin builds it), so the locale is `i18n.global.locale.value`.

### Routing (`src/router/index.ts`)

Routes use `meta.stateRequired` to indicate OAuth state is needed. A `beforeEach` guard redirects to the error page if state is missing. The router accounts for Vite's `BASE_URL` in redirects (see `redirectOrPush` in `VueUtils.ts`).

### Design system and branding

- `@sympauthy/design` is installed from its git tag (`github:sympauthy/sympauthy-design#vX.Y.Z`), not from npm. npm builds its `dist/` through `prepare`, so never install with `--ignore-scripts`. `.npmrc` sets `allow-git=all`, because npm 12, which Renovate runs, refuses git dependencies by default, and Renovate could not update the lockfile without it; `root` is not enough, since `npm ci` counts the `git+ssh` URL in the lockfile as a transitive git dependency.
- Use its components (`SaBrandLogo`, `SaButton`, `SaCard`, `SaAlert`, `SaDialog`, `SaSkeleton`, `SaSpinner`, `SaCopyableValue`, `SaCopyButton`, `SaField`, `SaInput`, `SaLoadingState`, and the rest of its exports) and its `.sa-link` rule rather than writing new ones. Pages follow its [flow specification](https://sympauthy.github.io/sympauthy-design/flow).
- A deployment's brand comes from the server under `/branding`. `index.html` links `/branding/tokens.css` and `/branding/icon`, `BasePage` draws the logo with `SaBrandLogo`, and `main.ts` fetches `/branding/brand.json` once before mounting and provides it under `brandKey`.
- We get its dependencies transitively, so the flow stays aligned on the versions the design system is built with: `@heroicons/vue` (its dependency), and `reka-ui` and `vue-i18n` (its peer dependencies, which npm installs) are deliberately not listed in this project's `package.json`, and upgrading the design system upgrades them. Import them as usual, and don't add them back. If they must be listed for a reason, stay within the design system's range: npm only warns outside a peer range, and the design system's components would run on a version they were not built for.
- Never write a hex value or a color outside the theme: `bg-primary`, `text-gray-500` and the like read the server's tokens, and turn dark with them.

### Validation codes

A code is submitted only when the person asks for it, with Enter or the submit button. `ValidationCodeInputField` never submits by itself, whether its boxes were filled by typing, by pasting or by the keyboard's one-time-code suggestion: submitting on a change sends requests that race, and they can fail a session after its code has succeeded. After a failed submission the code stays in the boxes, so that the person can correct a digit without retyping the whole code.

A date the server publishes, such as a code's `resend_date`, is reached by the server's clock, not the device's: count down to it with `useCountdownTo` (`src/utils/CountdownUtils.ts`), and read the server's time from `useServerClock().now()`, which `AbstractApi` sets from the `Date` header of every response that went through.

### Key Directories

- `src/pages/` — Page-level components (SignIn, SignUp, Claims, MFA)
- `src/components/` — Reusable UI components (Common* prefix for base elements)
- `src/services/` — Business logic (claim form building, validation schema generation)
- `src/client/api/` — API endpoint wrappers
- `src/client/model/` — TypeScript models with AJV JSON schemas
- `src/stores/` — Pinia stores (ConfigurationStore, StateStore)
- `src/locales/` — i18n translations

### Path Aliases

- `@` → `./src` (configured in tsconfig and vite)

### Dev Server

Vite proxies `/api` and `/branding` requests to `http://localhost:8080` (the sympauthy backend).

## Issues

**A milestone is named by the version it releases, in full: `X.Y.Z`**, the tag `vX.Y.Z` without its
`v` — `0.6.0`, never `0.6`. `Future` holds what no release is planned for yet; it is not a version.

## Git Workflow

- **Merge PRs with the squash strategy.** `--delete-branch` removes both the remote branch and the local branch as part of the merge:

  ```bash
  gh pr merge --squash --delete-branch
  ```

- After the merge, switch back to `main` and pull the squashed commit:

  ```bash
  git checkout main && git pull
  ```

- If the PR was merged via the GitHub web UI (remote branch already deleted), clean up the local branch too:

  ```bash
  git branch -d <branch>
  ```

## Documentation

- **Functional documentation**: https://sympauthy.github.io/documentation/functional/
- **Contributing guidelines**: https://sympauthy.github.io/documentation/contributing/
- **Backend repository**: https://github.com/sympauthy/sympauthy

## Code Style

- Prettier: 2-space indent, no trailing commas, 100 char line width, single quotes
- ESLint: Vue 3 recommended + TypeScript + Prettier integration
- Components use `<script setup lang="ts">` with Composition API
- **Always run `npm run format` before committing** to ensure all files pass the CI format check
