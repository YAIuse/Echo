import { beforeEach, describe, expect, it } from 'vitest'

import {
	Echo,
	EchoClient,
	type EchoCreateConfig,
	EchoError,
	EchoMethods,
	type EchoRequestOptions
} from '../src/index.ts'

import { deepFreeze } from './helpers.ts'
import {
	expectFetchCalledWith,
	fetchCall,
	fetchMock,
	mockFetchJsonFailedOnce,
	mockFetchJsonSuccessOnce,
	mockFetchOnce,
	mockFetchRejectOnce
} from './mock.ts'

const BASE_URL = 'https://api.example.com/api'
const DEFAULT_HEADERS = { 'Content-Type': 'application/json' }
const EXPECTED_HEADERS = { 'content-type': 'application/json' }
const RESOURCE_URL = `${BASE_URL}/resource`
const JSON_BODY = { name: 'Echo' }

const httpClients = [
	{
		name: 'EchoClient',
		create: (config?: EchoCreateConfig) => new EchoClient(deepFreeze(config))
	},
	{
		name: 'Echo instance',
		create: (config?: EchoCreateConfig) => new Echo().create(deepFreeze(config))
	}
]

const methodCases = [
	{
		method: 'GET',
		body: undefined,
		invoke: (client: EchoMethods, options?: EchoRequestOptions) =>
			client.get('/resource', options)
	},
	{
		method: 'HEAD',
		body: undefined,
		invoke: (client: EchoMethods, options?: EchoRequestOptions) =>
			client.head('/resource', options)
	},
	{
		method: 'OPTIONS',
		body: undefined,
		invoke: (client: EchoMethods, options?: EchoRequestOptions) =>
			client.options('/resource', options)
	},
	{
		method: 'DELETE',
		body: undefined,
		invoke: (client: EchoMethods, options?: EchoRequestOptions) =>
			client.delete('/resource', options)
	},
	{
		method: 'POST',
		body: JSON_BODY,
		invoke: (client: EchoMethods, options?: EchoRequestOptions) =>
			client.post('/resource', JSON_BODY, options)
	},
	{
		method: 'PUT',
		body: JSON_BODY,
		invoke: (client: EchoMethods, options?: EchoRequestOptions) =>
			client.put('/resource', JSON_BODY, options)
	},
	{
		method: 'PATCH',
		body: JSON_BODY,
		invoke: (client: EchoMethods, options?: EchoRequestOptions) =>
			client.patch('/resource', JSON_BODY, options)
	}
] satisfies Array<{
	method: string
	body: object | undefined
	invoke: (
		client: EchoMethods,
		options?: EchoRequestOptions
	) => Promise<unknown>
}>

describe.each(httpClients)('$name', ({ create }) => {
	let client: EchoMethods

	beforeEach(() => {
		client = create({
			baseURL: BASE_URL,
			headers: DEFAULT_HEADERS
		})
	})

	describe('request configuration', () => {
		it('works without a default configuration', async () => {
			mockFetchJsonSuccessOnce()

			await create().get('/resource')

			expectFetchCalledWith('/resource', { method: 'GET' })
		})

		it('merges request headers and overrides matching defaults', async () => {
			const configuredClient = create({
				baseURL: BASE_URL,
				headers: { ...DEFAULT_HEADERS, Authorization: 'Bearer default' }
			})
			mockFetchJsonSuccessOnce()

			const response = await configuredClient.get('/resource', {
				headers: {
					Authorization: 'Bearer request',
					'X-Request-ID': 'request-123'
				}
			})
			const expectedHeaders = {
				'content-type': 'application/json',
				authorization: 'Bearer request',
				'x-request-id': 'request-123'
			}

			expect(response.config.headers).toEqual(expectedHeaders)
			expect(response.request.headers).toEqual(expectedHeaders)

			expectFetchCalledWith(RESOURCE_URL, { headers: expectedHeaders })
		})

		it('allows a request to override the default baseURL', async () => {
			mockFetchJsonSuccessOnce()

			await client.get('/resource', { baseURL: 'https://other.example.com/v1' })

			expectFetchCalledWith('https://other.example.com/v1/resource')
		})

		it('passes query params to the request URL', async () => {
			mockFetchJsonSuccessOnce()

			await client.get('/search', {
				params: { q: 'hello world', tag: ['one', 'two'] }
			})

			expectFetchCalledWith(
				`${BASE_URL}/search?q=hello%20world&tag=one&tag=two`
			)
		})

		it('lets a request override the default options of fetch', async () => {
			const { signal } = new AbortController()
			const configuredClient = create({
				credentials: 'omit',
				cache: 'no-store'
			})

			mockFetchJsonSuccessOnce()

			await configuredClient.get('/resource', {
				credentials: 'include',
				signal
			})

			expectFetchCalledWith('/resource', {
				credentials: 'include',
				cache: 'no-store',
				signal
			})
		})

		it('does not change the default configuration between requests', async () => {
			mockFetchJsonSuccessOnce()

			await client.get('/resource', {
				baseURL: 'https://other.example.com',
				headers: { Authorization: 'Bearer request', 'X-Once': '1' }
			})

			mockFetchJsonSuccessOnce()

			await client.get('/resource')

			expect(fetchMock).toHaveBeenNthCalledWith(
				1,
				'https://other.example.com/resource',
				expect.objectContaining({
					method: 'GET',
					headers: {
						authorization: 'Bearer request',
						'content-type': 'application/json',
						'x-once': '1'
					}
				})
			)

			expect(fetchMock).toHaveBeenNthCalledWith(
				2,
				RESOURCE_URL,
				expect.objectContaining({
					method: 'GET',
					headers: {
						'content-type': 'application/json'
					}
				})
			)
		})
	})

	describe('HTTP methods', () => {
		it.each(methodCases)(
			'sends a $method request',
			async ({ method, body, invoke }) => {
				mockFetchJsonSuccessOnce()

				await invoke(client)

				expectFetchCalledWith(RESOURCE_URL, {
					method,
					headers: { 'content-type': 'application/json' },
					...(body && { body: JSON.stringify(body) })
				})
			}
		)

		it.each(methodCases)(
			'passes the request options to a $method request',
			async ({ invoke }) => {
				mockFetchJsonSuccessOnce()

				await invoke(client, { params: { page: 2 } })

				expectFetchCalledWith(`${RESOURCE_URL}?page=2`)
			}
		)

		it('sends the request described by the config', async () => {
			mockFetchJsonSuccessOnce()

			await client.request({
				method: 'PATCH',
				url: '/resource',
				body: JSON_BODY
			})

			expectFetchCalledWith(RESOURCE_URL, {
				method: 'PATCH',
				body: JSON.stringify(JSON_BODY)
			})
		})

		it('omits the body when a body method is called without one', async () => {
			mockFetchJsonSuccessOnce()
			await client.post('/resource')

			expectFetchCalledWith(RESOURCE_URL, { method: 'POST' })
			expect(fetchCall().init).not.toHaveProperty('body')
		})

		it('removes the default Content-Type for FormData requests', async () => {
			mockFetchJsonSuccessOnce()
			const body = new FormData()
			body.append('file', new Blob(['content']), 'file.txt')

			const response = await client.post('/upload', body)

			expect(response.request.headers?.['Content-Type']).toBeUndefined()

			expectFetchCalledWith(`${BASE_URL}/upload`, {
				method: 'POST',
				body: expect.any(FormData)
			})
		})
	})

	describe('response', () => {
		it('returns the response with its config and built request', async () => {
			mockFetchJsonSuccessOnce()

			const response = await client.get('/resource')

			expect(response).toEqual({
				data: { ok: true },
				status: 200,
				statusText: 'OK',
				headers: { 'content-type': 'application/json' },
				config: {
					baseURL: BASE_URL,
					headers: EXPECTED_HEADERS,
					method: 'GET',
					url: '/resource'
				},
				request: {
					headers: EXPECTED_HEADERS,
					method: 'GET',
					url: RESOURCE_URL
				}
			})
		})

		it('applies the requested responseType', async () => {
			mockFetchOnce('plain text', {
				headers: { 'Content-Type': 'text/plain' }
			})

			const response = await client.get('/resource', { responseType: 'text' })

			expect(response.data).toBe('plain text')
			expect(response.request.responseType).toBe('text')
		})
	})

	describe('error handling', () => {
		it('throws an EchoError with the parsed response for an unsuccessful HTTP response', async () => {
			mockFetchJsonFailedOnce()

			const reject = await client.get('/missing').catch(e => e)

			expect(reject).toBeInstanceOf(EchoError)
			expect(reject).toMatchObject({
				message: 'Not Found',
				config: {
					baseURL: BASE_URL,
					headers: EXPECTED_HEADERS,
					method: 'GET',
					url: '/missing'
				},
				request: {
					headers: EXPECTED_HEADERS,
					method: 'GET',
					url: `${BASE_URL}/missing`
				},
				response: {
					data: { message: 'Not Found' },
					status: 404,
					statusText: 'Not Found',
					headers: { 'content-type': 'application/json' }
				}
			})
		})

		it('wraps a network error in EchoError and preserves it as the cause', async () => {
			mockFetchRejectOnce()

			const reject = await client.get('/offline').catch(e => e)

			expect(reject).toBeInstanceOf(EchoError)
			expect(reject).toMatchObject({
				name: 'EchoError',
				message: 'Network Error',
				config: {
					baseURL: BASE_URL,
					headers: EXPECTED_HEADERS,
					method: 'GET',
					url: '/offline'
				},
				request: {
					headers: EXPECTED_HEADERS,
					method: 'GET',
					url: `${BASE_URL}/offline`
				},
				response: undefined,
				cause: expect.any(Error)
			})
		})

		it('keeps the AbortError as the cause when the request is aborted', async () => {
			const controller = new AbortController()
			fetchMock.mockImplementationOnce(
				(_url, init) =>
					new Promise((_resolve, reject) => {
						const signal = init?.signal
						if (signal?.aborted) return reject(signal.reason)

						signal?.addEventListener('abort', () => reject(signal.reason))
					})
			)

			const request = client.get('/slow', { signal: controller.signal })
			controller.abort()

			await expect(request).rejects.toBeInstanceOf(EchoError)
			await expect(request).rejects.toMatchObject({
				cause: { name: 'AbortError' }
			})
		})
	})
})
