# Changelog

All notable changes to this project are documented in this file.

This changelog follows the principles of **Keep a Changelog** and adheres to **Semantic Versioning**.

---

## **[0.7.0](https://github.com/YAIuse/Echo/releases/tag/v0.7.0)** (2026-11-30)

Full refactor of the core: the behavior is now much closer to **Axios**.

### Added:

- New request options:
  - `timeout` — request timeout in milliseconds.
  - `validateStatus` — defines which statuses resolve the promise (default: `2xx`).
  - `params` can now be `URLSearchParams` as well as a plain object.
- `head` and `options` methods, `HEAD` and `OPTIONS` in `EchoMethod`.
- Error codes:
  - `EchoErrorCode`: `ERR_NETWORK`, `ERR_CANCELED`, `ERR_TIMEOUT`, `ERR_BAD_RESPONSE`.
  - `EchoError.code`, `EchoError.cause` and `EchoError.toJSON()`.
  - `getErrorCode` helper.
- Request body serialization by `Content-Type`:
  - `application/x-www-form-urlencoded` and `multipart/form-data` are built from plain objects (arrays become repeated keys, `Date` becomes ISO string, `Blob` is allowed in `multipart/form-data`).
  - `content-type: application/json` is set automatically for JSON bodies.
  - `URLSearchParams`, typed arrays and `ArrayBuffer` are sent as is.
  - `duplex: 'half'` is set automatically for `ReadableStream` bodies.
- Aborted requests are rejected with `ERR_CANCELED` (own `signal`) or `ERR_TIMEOUT` (`timeout`), also when the abort happens while the response body is being read. `timeout` and `signal` can be combined.
- Utilities: `buildRequest`, `mergeConfig`, `parseResponse` and shared `helpers`.
- Documentation:
  - New sections: `Request Body`, `Response Parsing`, `Timeout and Cancellation`.
  - Described error codes, `validateStatus`, merging rules and `params` handling.

### Changed:

- **BREAKING:** Interceptors are rewritten as promise chains:
  - `onRejected` handles errors of the previous links only and the returned value now **recovers** the request. To keep the request rejected, `throw` the error instead of returning it.
  - Request and response chains are isolated: an unhandled request interceptor error rejects the request without calling `fetch`, network errors no longer go through request interceptors.
  - `eject` returns `void`.
- **BREAKING:** Request interceptors receive the final `EchoRequest` (built `url`, serialized `body`, lower-cased headers) instead of `EchoConfig`.
- **BREAKING:** Header names are lower-cased in `config`, `request` and `response.config` (`Content-Type` and `content-type` are no longer duplicated).
- **BREAKING:** Response parsing:
  - Removed fallback to automatic parsing with `console.warn`: an explicit `responseType` that cannot be parsed rejects with `ERR_BAD_RESPONSE` and the parse error in `cause`.
  - Automatic parsing no longer hides errors with `null`; an invalid JSON with a JSON `Content-Type` is returned as text; an empty body (`204`, `205`, `Content-Length: 0`) is `null`.
  - An unsupported `responseType` throws `TypeError` before the request is sent (was `SyntaxError` wrapped into `EchoError` after the request).
- **BREAKING:** Request body:
  - `Content-Type` is removed only for `FormData` (was also removed for `Blob`).
  - Falsy bodies (`0`, `false`) are sent now.
- **BREAKING:** URL building:
  - Empty string params are kept (`key=`), non-primitive params throw `TypeError`.
  - A trailing slash in `url` is preserved.
  - Protocol-relative URLs (`//host/path`) are treated as absolute.
- **BREAKING:** Error messages are built by `getErrorMessage`: a string or `message` (string or array of strings, up to 200 characters) from `response.data`, then `statusText`, then `Request failed with status code <status>`. The message is always a string.
- **BREAKING:** `EchoError` properties `config`, `request` and `response` are non-enumerable.
- **BREAKING:** Types:
  - `EchoInterceptors` renamed to `EchoInterceptorsType`.
  - `EchoRequestInterceptors` is now `Map<string, EchoInterceptor<EchoRequest>>`.
  - `EchoSearchParams` accepts `URLSearchParams` and `Record<string, any>`.
  - `onRejected` error type is `unknown` (was `any`).
  - Protected `EchoFetch.fetch` renamed to `send`, `configurator` removed.
- `deepMerge` replaced with `mergeConfig`:
  - Headers are merged case-insensitively.
  - `undefined` values do not override the instance config.
  - `body` is not merged.
- `echo.create()` inherits the config of the instance it is called on.
- `url` and `method` of a call can no longer be overridden by `options`.
- `isEchoError` checks the value type before reading `name`.
- Renamed utilities: `formattedBody` → `serializeBody`, `errorMessage` → `getErrorMessage`.
- Refactored `Echo`, `EchoClient` and `EchoFetch`: shorter and clearer code.
- Tooling:
  - Tests moved from `jest` to `vitest`, rewritten and extended (new tests for `fetch`, `buildRequest`, `mergeConfig`, `parseResponse`, `serializeBody`, `helpers`).
  - Build moved from `tsc` + `esbuild` to `tsdown` (ESM + CJS + types).
  - Source imports use `.ts` extensions.
  - Updated scripts, dependencies and `tsconfig`.

### Removed:

- `duplex` option from `EchoConfig` (set automatically for `ReadableStream` bodies).
- `deepMerge` and `formattedBody` utilities.
- Dev dependencies: `jest`, `ts-jest`, `jest-fetch-mock`, `@types/jest`, `esbuild`, `rimraf`.

### Fixed:

- `#hash` in `url` broke the query string when `params` were used.
- `URLSearchParams` and typed arrays were serialized as JSON.
- Prototype pollution through `__proto__` key when merging configs.
- Response parsing errors were silently turned into `null`.

---

## **[0.6.2](https://github.com/YAIuse/Echo/releases/tag/v0.6.2)** (2026-08-27)

### Fixed:

- Replaced `.npmignore` with the `files` configuration in `package.json` to ensure only required package files are published.

---

## **[0.6.1](https://github.com/YAIuse/Echo/releases/tag/v0.6.1)** (2026-08-27)

### Changed:

- Improved CI workflows:

### Fixed:

- Corrected package `exports` configuration.

---

## **[0.6.0](https://github.com/YAIuse/Echo/releases/tag/v0.6.0)** (2026-07-30)

### Changed:

- Update dependencies and `typescript` version 5 > 6.
- Improved tests.

## **[0.5.0](https://github.com/YAIuse/Echo/releases/tag/v0.5.0)** (2026-01-31)

### Changed:

- Refactor code and types.
- Updated `configurator` logic related to `request.body`.
- Updated documentation:
  - Changed badge `bundle size`.
- Improved tests and renamed to English language.

### Fixed:

- Incorrect usage of `errorMessage` inside internal logic.

---

## **[0.4.0](https://github.com/YAIuse/Echo/releases/tag/v0.4.0)** (2026-01-01)

### Changed:

- Test coverage improvements across client and core logic.
- URL & params building:
  - `buildUrl` and `buildParams` logic merged into a single flow.
  - `buildFullUrl` renamed to `buildUrl` (tests updated accordingly).
- Refactored `Echo` client.
- Updated `EchoCreateConfig` type.
- Improved `deepMerge` implementation:
  - Removed redundant object cloning.
- Updated project dependencies and scripts.

### Fixed:

- Incorrect error output in `Echo` instance for request errors.

---

## **[0.3.0](https://github.com/YAIuse/Echo/releases/tag/v0.3.0)** (2025-12-27)

### Added:

- Package json updates:
  - Added `exports` field for proper ESM/CJS support.
  - Added `sideEffects: false` for tree-shaking optimization.
- TypeScript updates:
  - `tsconfig.build.json` now sets `verbatimModuleSyntax: false` for better compatibility.
  - `moduleResolution` updated to `bundler` for ESM-friendly resolution.

### Changed:

- Changing imports due to the removal of `baseUrl`.
- Changing script `bundle` for the correct assembly of ESM/CJS.

### Fixed:

- Now all `.ts` files in src are included in the build, not just `index.ts`.

---

## **[0.2.0](https://github.com/YAIuse/Echo/releases/tag/v0.2.0)** (2025-12-23)

### Added:

- New response parsing pipeline:
  - `parseByContentType` — automatic response parsing based on Content-Type.
  - `parseByResponseType` — explicit parsing via `responseType`.
- Extended `returnResponseData` logic with clearer separation of responsibilities.
- New `errorMessage` utility for reusable error message generation.
- Additional test coverage:
  - `errorMessage` utility tests.
  - `buildParams` tests.
  - Extended `client` and `echo` tests.

### Changed:

- Updated type `requestType`.
- Refactored utils API:
  - Utilities are now exported as functions instead of arrow constants (`() => {} → function`).
- Updated and refactored existing tests for better structure and clarity.

### Fixed:

- Removed redundant internal `try-catch` logic in `runRejected` for Echo.
- Documentation updates and small fixes in `README`.

---

## **[0.1.0](https://github.com/YAIuse/Echo/releases/tag/v0.1.0)** (2025-12-06)

### Added:

- Core HTTP client built on top of the native `fetch` API.

- Echo client providing:
  - Automatic URL construction (`baseURL`, `params`).
  - Intelligent body formatting.
  - Automatic removal of `Content-Type` for `FormData` and `Blob`.
  - Unified response handling for all formats:
    - `json`, `text`, `blob`, `arrayBuffer`, `formData`, `stream`, `original`.

  - Fully typed request and response models.
  - Built‑in `EchoError` with complete request/response context.

- Default echo instance for straightforward usage.

- Echo class with full interceptor support:
  - Request interceptors (`onFulfilled`, `onRejected`).
  - Response interceptors (`onFulfilled`, `onRejected`).
  - Interceptor management utilities: `use`, `eject`, `clear`.

- Utility functions:
  - `deepMerge`
  - `buildFullUrl`
  - `formattedBody`

- TypeScript architecture:
  - Strict typings for configuration, requests, and responses.
  - Extendable interface definitions.
  - Helpful runtime type guard: `isEchoError`.

- Complete HTTP method support:
  - `get`, `post`, `put`, `patch`, `delete`, `request`.

- Consistent error propagation pipeline:
  - Unified error structure across all layers.
  - Retry‑friendly response interceptor design.

- Initial documentation and usage examples.

---

This release establishes a clean, typed, and extensible foundation for the Echo ecosystem.
