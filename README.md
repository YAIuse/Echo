<div align="center">
    <a href="https://github.com/yaiuse/echo/" target="blank">
        <img src="https://raw.githubusercontent.com/yaiuse/echo/main/public/favicon.svg" width="500" alt="Project Logo" />
    </a>
</div>

<p align="center">An HTTP client built on fetch, offering an Axios-like experience with support for interceptors.</p>

<div align="center">

[![GitHub Repo](https://img.shields.io/badge/GitHub-Repo-blue?logo=github)](https://github.com/yaiuse/Echo)
[![npm Package](https://img.shields.io/npm/v/@yaiuse/echo?color=blue&logo=npm)](https://www.npmjs.com/package/@yaiuse/echo)
[![npm Downloads](https://img.shields.io/npm/dm/@yaiuse/echo?color=green&logo=npm)](https://www.npmjs.com/package/@yaiuse/echo)
[![Install Size](https://img.shields.io/badge/dynamic/json?url=https://packagephobia.com/v2/api.json?p=@yaiuse/echo@latest&query=$.install.pretty&label=install%20size&style=flat-square)](https://packagephobia.com/result?p=@yaiuse/echo@latest)
[![Bundle Size](https://img.shields.io/bundlejs/size/@yaiuse/echo@latest?label=bundle%20size&format=both)](https://bundlejs.com/?q=%40yaiuse%2Fecho%40latest&treeshake=%5B*%5D)
[![Build Status](https://img.shields.io/github/actions/workflow/status/yaiuse/Echo/tests.yml?branch=main&logo=githubactions)](https://github.com/yaiuse/Echo/actions)
[![Coverage Status](https://codecov.io/gh/yaiuse/Echo/branch/main/graph/badge.svg)](https://app.codecov.io/gh/yaiuse/Echo)
[![Snyk Security](https://snyk.io/test/npm/@yaiuse/echo/badge.svg)](https://snyk.io/test/npm/@yaiuse/echo)
[![License](https://img.shields.io/github/license/yaiuse/Echo?color=green)](https://github.com/yaiuse/Echo/blob/main/LICENSE)

</div>

## Table of Contents

- [Description](#description)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Request Methods](#request-methods)
- [Creating an Instance](#creating-an-instance)
- [Request Config](#request-config)
  - [Timeout and Cancellation](#timeout-and-cancellation)
- [Request Body](#request-body)
- [Response Schema](#response-schema)
- [Response Parsing](#response-parsing)
- [Interceptors](#interceptors)
  - [Request Interceptors](#request-interceptors)
  - [Response Interceptors](#response-interceptors)
- [Error Handling](#error-handling)
- [Using multipart/form-data](#using-multipartform-data)
- [TypeScript & ES6](#typescript--es6)
- [License](#license)

## Description

This is a lightweight HTTP client based on the built-in `fetch`, featuring a convenient syntax similar to [Axios](https://github.com/axios/axios). The library supports interceptors for requests and responses, making it easier to add headers, handle errors, log requests, and manage other networking aspects.

## Installation

```bash
# using npm
$ npm install @yaiuse/echo
# or using yarn
$ yarn add @yaiuse/echo
# or using bun
$ bun add @yaiuse/echo
```

## Quick Start

After installation, you can use an instance created via create to benefit from interceptors:

> **Note:** Only instances created via `echo.create(config)` support interceptors. The default `echo` instance (created without `create`) does not support interceptors.

```javascript
import echo from '@yaiuse/echo'

// Create an instance with base configuration and interceptors support
const echoBase = echo.create({
	baseURL: 'http://localhost:4200/api',
	headers: { 'Content-Type': 'application/json' }
})

// GET request with then
echoBase
	.get('/users')
	.then(response => {
		console.log(response)
	})
	.catch(error => {
		console.log(error)
	})

// POST request with async/await
const response = await echoBase.post('/login', {
	username: 'admin',
	password: '123456'
})
```

## Request Methods

The instance (or the default `echo`) supports the following methods:

- `request(config)`
- `get(url, options?)`
- `head(url, options?)`
- `options(url, options?)`
- `post(url, body?, options?)`
- `put(url, body?, options?)`
- `patch(url, body?, options?)`
- `delete(url, options?)`

Where:

- `url` — A string indicating the endpoint. If `baseURL` is set, it will be prepended unless `url` is an absolute path (e.g., starting with `http://` or `https://`, in which case `baseURL` will be ignored).
- `body` — The request body for methods that allow sending data (`POST`, `PUT`, `PATCH`).
- `options` — Additional configuration (`headers`, `params`, `responseType`, `timeout`, etc.). The `url` and `method` of the call always win over `options`.

## Creating an Instance

Example of creating an instance:

```javascript
import echo from '@yaiuse/echo'

// Define configuration
const config: EchoCreateConfig = {
    baseURL: 'http://localhost:4200/api',
    headers: {
        'Content-Type': 'application/json'
    },
    credentials: 'include'
}

// Create an Echo instance with interceptors support
const echoBase = echo.create(config)

// Use `echoBase` like `echo`
const response = await echoBase.get('/users')
```

You can also create a minimal version of `echo`, acting as a simple wrapper around `fetch`:

```javascript
const echoServer = new EchoClient(config)
```

This can be useful for middleware requests that do not require interceptors or additional logic:

```javascript
const echoServer = (
    accessToken?: string,
    refreshToken?: string,
): EchoClientInstance =>
    new EchoClient({
        ...config,
        headers: {
            ...(accessToken && { Authorization: BEARER(accessToken) }),
            ...(refreshToken && { Cookie: REFRESH(refreshToken) })
        }
    })
```

## Request Config

These are the available configuration parameters for making requests:

```javascript
{
    // Base URL to be prepended to `url`
    baseURL: 'https://api.example.com',

    // The endpoint for the request
    url: '/user',

    // HTTP method (GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS)
    method: 'GET',

    // Request headers (names are case-insensitive)
    headers: { 'Content-Type': 'application/json' },

    // URL parameters: a plain object or URLSearchParams
    params: { limit: 10 },

    // Request body (for `request()`; `post`, `put` and `patch` take it as the second argument)
    body: { name: 'John' },

    // Expected response type: 'json' | 'text' | 'arrayBuffer' | 'blob' | 'formData' | 'stream' | 'original'
    // If omitted, the type is detected by the response `Content-Type`
    responseType: 'json',

    // Request timeout in milliseconds (0 or omitted — no timeout)
    timeout: 5000,

    // Defines which statuses resolve the promise; others reject with `EchoError`
    // Default: status >= 200 && status < 300
    validateStatus: status => status >= 200 && status < 300,

    // AbortSignal for cancelling the request
    signal: controller.signal,

    // Other fields supported by fetch (credentials, cache, mode, ...)
}
```

Example:

```javascript
echoBase.get('/users', { params: { limit: 10 } })
```

### Merging

Request options are deep-merged over the instance config:

- Header names are lower-cased, so `Content-Type` from `echo.create()` and `content-type` from a request never duplicate.
- `undefined` values are ignored and do not override the instance config.
- Arrays and plain objects are cloned, `body` is never merged and is passed as is.

### Params

`params` can be a plain object or `URLSearchParams`:

```javascript
echoBase.get('/users?sort=asc#top', {
	params: { role: ['admin', 'editor'], active: true, since: new Date() }
})
// /users?sort=asc&role=admin&role=editor&active=true&since=2026-11-30T00%3A00%3A00.000Z#top
```

- Arrays are sent as repeated keys.
- `null` and `undefined` values are skipped, empty strings are kept (`name=`).
- `Date` values are sent as ISO strings.
- An existing query string and a `#hash` in `url` are preserved.
- Any other value (object, function, symbol) throws a `TypeError`.

If `url` is absolute (`https://...` or `//host/...`), `baseURL` is ignored. A trailing slash in `url` is preserved.

### Timeout and Cancellation

```javascript
// Reject with `ERR_TIMEOUT` after 5 seconds
await echoBase.get('/report', { timeout: 5000 })

// Cancel manually, rejects with `ERR_CANCELED`
const controller = new AbortController()
const request = echoBase.get('/users', { signal: controller.signal })
controller.abort()
```

`timeout` and `signal` can be used together — whichever fires first aborts the request. A request aborted while the response body is still being read is rejected too, and the `EchoError` keeps the `response` (status and headers).

## Request Body

The body is serialized by its type and the `Content-Type` header:

| Body                                                                                                   | Sent as                                                                     |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `string`, `Blob`, `FormData`, `URLSearchParams`, `ArrayBuffer`, typed arrays, `ReadableStream`, `null` | As is                                                                       |
| Plain object with `Content-Type: application/x-www-form-urlencoded`                                    | URL-encoded string                                                          |
| Plain object with `Content-Type: multipart/form-data`                                                  | `FormData` (the header is removed so that `fetch` adds the boundary itself) |
| Anything else (object, array, number, boolean)                                                         | JSON. `content-type: application/json` is added if no content type is set   |

For form types the body must be a plain object: values may be primitives or `Date` (ISO string), arrays are sent as repeated keys, `null` and `undefined` are skipped, `Blob` is allowed in `multipart/form-data`. Any other value throws a `TypeError`.

A `ReadableStream` body is sent with `duplex: 'half'` automatically.

```javascript
// JSON — Content-Type is set automatically
await echoBase.post('/users', { name: 'John' })

// application/x-www-form-urlencoded
await echoBase.post(
	'/login',
	{ username: 'admin', password: '123456' },
	{ headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
)
```

## Response Schema

A response object contains:

```javascript
{
    // Data returned by the server
    data: {},

    // HTTP status code
    status: 200,

    // Status message
    statusText: 'OK',

    // Response headers (lower-case names)
    headers: {},

    // Request configuration
    config: {},

    // The final request instance
    request: {}
}
```

Example:

```javascript
echoBase.get('/users').then(response => {
	console.log(response.data)
	console.log(response.status)
	console.log(response.statusText)
	console.log(response.headers)
	console.log(response.config)
	console.log(response.request)
})
```

## Response Parsing

Without `responseType`, the body is parsed by the response `Content-Type`:

- `application/json` and `+json` — parsed JSON (if the body is not valid JSON, the text is returned).
- `text/*`, `application/xml` and `+xml` — string.
- `multipart/form-data` and `application/x-www-form-urlencoded` — `FormData`.
- Anything else — `Blob`.
- An empty body (`204`, `205`, `Content-Length: 0`, no body) — `null`.

With an explicit `responseType` the body is parsed exactly as requested, without any fallback. `json` is strict: an empty body gives `null`, an invalid one is an error.

```javascript
const { data } = await echoBase.get('/report.pdf', { responseType: 'blob' })
```

The body is parsed for failed statuses too, so `error.response.data` is available. If parsing fails, the request is rejected with `EchoError` (`ERR_BAD_RESPONSE`) and the original error in `cause`. An unsupported `responseType` throws a `TypeError` before the request is sent.

## Interceptors

Interceptors let you intercept and modify requests or responses (and even errors) before they are handled by your application. They are available on instances created via `echo.create(config)` and can be asynchronous:

## Request Interceptors

Request interceptors receive the **final request** (`EchoRequest`): the `url` is already built from `baseURL` and `params`, the `body` is serialized, and header names are lower-cased.

### Purpose:

- **onFulfilled**: Modify the final request before sending.
- **onRejected**: Handle an error from a previous request interceptor or recover from it.

### Example:

```javascript
const echoAuth = echo.create(config)

echoAuth.interceptors.request.use(
	'auth',
	// Optionally, you can pass null
	request => {
		// Example of appending Authorization header without overwriting other headers.
		// Header names are lower-cased, so use lower-case names here
		request.headers = {
			...request.headers,
			authorization: 'Bearer myToken'
		}
		return request
	},
	error => {
		// Optionally handle an error from a previous request interceptor
		throw error
	}
)
```

## Response Interceptors

### Purpose:

- **onFulfilled**: Transform or inspect successful responses.
- **onRejected**: Handle errors (network errors, timeouts, cancellations, failed statuses) or recover from them.

### Example:

```javascript
echoAuth.interceptors.response.use(
	'auth',
	// Optionally, you can pass null
	response => {
		// Optionally modify response
		return response
	},
	async error => {
		// Example of response error handling
		if (isEchoError(error)) {
			const originRequest: EchoConfig & { _isRetry?: boolean } = error.config
			const status401 = error.response?.status === 401
			const validRequest = !originRequest._isRetry && status401

			// Check valid request
			if (!validRequest) throw error
			originRequest._isRetry = true

			if (error.message === 'Jwt expired') {
				try {
					// Get new tokens
					await tokenService.getNewTokens()
					// Returning a response recovers the request
					return await echoAuth.request(originRequest)
				} catch {
					removeAccessToken()
				}
			}
			removeAccessToken()
		}

		// Throw the error if it is not handled
		// Always throw the error
		throw error
	}
)
```

### Execution Flow:

- Interceptors form a promise chain, as in Axios: handlers run sequentially in the order added, each `onFulfilled` receives the result of the previous link.
- An `onRejected` handles errors from the **previous** links; it does not catch an error thrown by the `onFulfilled` of the same interceptor.
- An `onRejected` that returns a value **recovers**: the value goes to the next link's `onFulfilled` and, at the end of the chain, becomes the result of the request. To keep the request rejected, `throw` the error.
- The request and response chains are isolated. If a request interceptor fails and the error is not handled, the request is rejected immediately: `fetch` is not called and response interceptors are not run.
- Network errors, timeouts, cancellations and failed statuses are `EchoError`s and go through the response `onRejected` handlers.

> **Note:** returning the error from `onRejected` does not reject the request, it resolves it with the error object as the value. Always `throw` an unhandled error.

### Managing Interceptors

You can manage interceptors with these methods:

- **Add an interceptor**:

```javascript
echoAuth.interceptors.request.use('uniqueKey', onFulfilled, onRejected)
echoAuth.interceptors.response.use('uniqueKey', onFulfilled, onRejected)
```

Registering an existing key replaces that interceptor in place and keeps its position. To move it, `eject` it first and register it again.

- **Remove a specific interceptor**:

```javascript
echoAuth.interceptors.request.eject('uniqueKey')
echoAuth.interceptors.response.eject('uniqueKey')
```

- **Clear all interceptors**:

```javascript
echoAuth.interceptors.request.clear()
echoAuth.interceptors.response.clear()
```

## Error Handling

An `EchoError` instance contains:

```javascript
{
    name: 'EchoError',
    message: string,          // Error message
    code?: EchoErrorCode,     // Error code, see below
    config: EchoConfig,       // Request configuration
    request: EchoRequest,     // The final request instance
    response?: EchoResponse,  // (Optional) The response object if available
    cause?: unknown           // (Optional) The original error
}
```

`config`, `request` and `response` are non-enumerable, so they do not flood `console.log` or `JSON.stringify`. `error.toJSON()` returns `name`, `message`, `code`, `status`, `method` and `url`.

### Error codes

| Code               | When                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------ |
| `ERR_NETWORK`      | `fetch` failed without an abort (offline, DNS, CORS, ...)                            |
| `ERR_CANCELED`     | The request was aborted via `signal`                                                 |
| `ERR_TIMEOUT`      | `timeout` was exceeded                                                               |
| `ERR_BAD_RESPONSE` | The status was rejected by `validateStatus` or the response body could not be parsed |

The codes are available as `EchoErrorCode`.

For a failed status the message is taken from `response.data` if it is a string or an object with `message` (a string or an array of strings, up to 200 characters). Otherwise `statusText` or `Request failed with status code <status>` is used.

Example:

```javascript
import echo, { EchoErrorCode, isEchoError } from '@yaiuse/echo'

echo.get('/user/12345').catch(error => {
	if (!isEchoError(error)) throw error

	console.log(error.message)
	console.log(error.code)
	console.log(error.config)
	console.log(error.request)

	if (error.code === EchoErrorCode.TIMEOUT) {
		// ...
	}

	if (error.response) {
		console.log(error.response.data)
		console.log(error.response.status)
		console.log(error.response.headers)
	}
})
```

Use `validateStatus` to treat some statuses as successful:

```javascript
// 404 resolves instead of rejecting
const response = await echo.get('/user/12345', {
	validateStatus: status => status < 500
})
```

> **Note:** errors caused by invalid usage — a body or `params` value that cannot be serialized, an unsupported `responseType` — are thrown as `TypeError` before the request is sent, not as `EchoError`.

## Using multipart/form-data

When sending **FormData**, you do not need to set the `Content-Type` header manually. `echo` will automatically remove it so that `fetch` applies the header with the boundary. Any other body (e.g. `Blob`) keeps the `Content-Type` you set.

A plain object can be sent as `multipart/form-data` as well, just set the header:

```javascript
await echoBase.post(
	'/upload',
	{ title: 'Avatar', file: fileBlob },
	{ headers: { 'Content-Type': 'multipart/form-data' } }
)
```

## TypeScript & ES6

Echo is fully typed and is designed for JavaScript ES6 and higher.

`timeout` relies on `AbortSignal.timeout()`, and using it together with your own `signal` relies on `AbortSignal.any()`, so the runtime must support them.

## License

This project is distributed under the [MIT license](./LICENSE).
