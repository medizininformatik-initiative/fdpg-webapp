# FDPG Webapp

Vue 3 + TypeScript single-page application for the FDPG portal (Antragsportal), built with Vite and
Element Plus, authenticated against Keycloak and talking to the FDPG API.

The repository produces **two** applications from one codebase:

- the **standard application**, the portal users work in, and
- the **print application**, a stripped-down build of the same components that the PDF service
  loads in headless Chromium to render proposal PDFs.

## Prerequisites

- Node.js 22 or newer (`.nvmrc` pins `22`, `package.json` requires `>=22`).
- Yarn.
- A reachable FDPG API and Keycloak. Point the app at a deployed environment, or at services you
  run locally, through the `VITE_*` variables described under Configuration.

### A note on the package manager

Both `yarn.lock` and `package-lock.json` are committed. Every pipeline in the repository uses
Yarn: the GitHub Actions workflows run `yarn install` with `cache: yarn`, and both Jenkinsfiles run
`corepack enable` followed by `yarn install`. The commands below therefore use Yarn.

The second lockfile is a pre-existing maintenance issue. Two lockfiles can drift apart and resolve
the same dependency ranges to different versions, so a local `npm install` may not reproduce what
CI builds. This README does not resolve it; neither lockfile has been changed.

## Installation

```bash
yarn install
```

## Development

```bash
yarn dev        # standard application on http://localhost:8080
yarn dev:print  # print application on http://localhost:8081
```

`yarn dev` runs Vite with `vite.config.app.ts` and the entry point `index.html`. `yarn dev:print`
runs it with `vite.config.print.ts` against `src/print-module`.

Both run in Vite's default mode, `development`, so they load `.env` and `.env.local`, plus
`.env.development` and `.env.development.local` if those exist. `.env.dev` is **not** one of them:
it is read only when you pass `--mode dev` explicitly.

## Configuration

Settings come from Vite env files. `.env` holds the committed defaults; `.env.dev`, `.env.prelive`,
`.env.prod` and `.env.ed.dev` are selected with `--mode`. `.env.local` is gitignored and is the
place for local overrides.

- `VITE_BASE_PATH` - base path the app is served under.
- `VITE_API_SERVER` - FDPG API base URL, including the `/api/v1` prefix.
- `VITE_KEYCLOAK_BASE_URL` - Keycloak origin. The auth plugin appends
  `/auth/realms/<realm>` itself, so give the origin only.
- `VITE_KEYCLOAK_REALM` - realm name.
- `VITE_KEYCLOAK_CLIENT_ID` - public client id used by the webapp.
- `VITE_FEASIBILITY_HOST` - feasibility portal the dashboard links out to.
- `VITE_API_TIMEOUT_SECONDS` - optional timeout for API requests. Despite its name, the value is in
  milliseconds. It defaults to `300000` (five minutes), and no committed env file sets it.

## Translations

```bash
yarn i18n:build
```

This regenerates the locale JSON files under `src/locales/` from the shared translation
spreadsheet, formats them with Prettier and applies the auto-fix pass. **It requires network
access.**

`i18n:build` is wired as `prebuild`, so it runs automatically before `yarn build`. It does _not_
run before `yarn build:print`, because npm and Yarn match pre-hooks by exact script name and there
is no `prebuild:print`. Run it by hand if a print build needs refreshed translations.

## Upload refusals

The API checks every uploaded file: the declared type against the accepted list, the file's own
bytes against that declaration, and the content against a malware scanner. A refusal comes back as
a coded error, and the **code**, not the HTTP status, decides what the user is told.

`src/utils/upload-error.util.ts` holds that mapping:

- `400-009` - the declared type is not one the path accepts.
- `400-021` - the file's content contradicts its declared type.
- `422-001` - the malware scan found a threat.
- `503-001` - the malware scanner could not be reached.
- `413-001` - the file is over the size limit.
- `500-001` - storing the file failed for another reason.
- `400-022` - a template workbook contains macros.
- `400-023` - a marked template's columns do not match the template.
- `400-024` - a marked template has no marked row.

A key whose text has not been published to the locale files yet falls back to
`general.genericError`, checked with `te` from `useI18n`, so a refusal is always readable rather
than showing the raw key. The Method A upload on page 3 adds titles of its own for the
`400-022` to `400-024` refusals.

`400-025` (`UploadLegacyWorkbook`, an old `.xls` workbook) is defined in
`src/types/bad-request-error.enum.ts` but has no entry in the mapping. The template upload and
page 3 therefore show their general message for a refused upload.

The two scanner outcomes are treated differently: a detected threat will never be accepted, so the
file is dropped from any pending list, while a scanner outage is temporary and the file is kept so
it can be retried.

The `accept` prop on `FdpgUpload` only filters the file picker. It is a convenience, not a control
- the API applies its own checks regardless of what the browser sends.

## Build

```bash
yarn build --mode dev          # standard application -> dist/
yarn build:print --mode prod   # print application    -> print-frontend/
```

Both scripts run `vue-tsc --noEmit` first, but that call checks no files (see Known
limitations), so a type error does not fail the build. Run `yarn type-check` before you build. Valid modes for the
standard build are `dev`, `prelive`, `prod` and `ed.dev`, each matching the `.env.<mode>` file of
that name. The print build is produced with `--mode prod` in CI.

`build:print` finishes by renaming `print-frontend/index.print.html` to `print-frontend/index.html`.
The PDF service serves the same build output as its static print frontend.

Container images are built from the build output, not inside it: `Dockerfile` serves `dist/` with
nginx, and `print.Dockerfile` packages `print-frontend/` into a busybox image.

## Tests

```bash
yarn test:unit          # Vitest with coverage
yarn test:unit --run    # single run instead of watch mode
```

`test:unit` is `vitest --coverage`. On a developer machine that starts Vitest in watch mode; add
`--run` for a one-shot run. In CI, Vitest detects the CI environment and runs once.

Tests execute in jsdom through `vitest.config.ts`, which extends the application Vite config.
Results are written to `reports/junit.xml` and coverage to `reports/coverage/` (text, HTML, lcov,
Cobertura and JSON).

A Playwright setup exists under `e2e/` with `playwright.config.ts` pointing at
`http://localhost:8080`, but it holds only an example spec and no package script is wired to it.
Run it directly with `npx playwright test` against an already-running dev server.

## Type checking and linting

```bash
yarn type-check  # vue-tsc against tsconfig.vitest.json
yarn lint        # ESLint across .vue, .ts and .js sources, applying fixes
```

## Known limitations

These apply to the Phase 1 delivery A build (December 2026).

- Unit tests need Node 22 (22.14.0 works). On Node 25, Vitest stops before the first test with
  `TypeError: localStorage.getItem is not a function`. The dev server and the build also run on
  Node 25.
- `vue-tsc --noEmit` without a project checks no files, because the root `tsconfig.json` lists none
  (`"files": []`). Use `yarn type-check`, which checks against `tsconfig.vitest.json`. On this
  revision it reports about 330 errors (16 December 2026), most of them in code older than Phase 1,
  so judge a change by whether it adds errors.
- Pictures in the guide page, in a data source's notes and in the template guidance must be PNG,
  JPEG or SVG, at most 2 MB. SVG is accepted and sanitized by the API before it is stored, and the
  web app shows every picture through `<img>` only. Uploads are still not scanned
  (`AV_ENABLED=false`).
- Pictures are not printed in the PDF. The print application prints the confirmed final-check
  statements, not the guide page or the notes.
- The PDF service does not build the print application. It serves its own copy of the
  `print-frontend/` output. After a change to `src/print-module` or to a component it uses, run
  `yarn build:print --mode prod` and give the new output to the PDF service. Until then, PDFs keep
  the old print layout. Delivery A changed the print page: the configured part, the data holders
  asked and the statements per data source.
- The data-holder choice on page 3 shows only for a configured data source with more than one data
  holder. It sits below the data source's tab, not inside it.
- MII and old DIfE applications keep their seven steps. Pages 2 (guide) and 9 (final check) appear
  only for applications to configured data sources, and no setting adds them for MII.
