import { describe, expect, it, vi } from 'vitest'

import { EchoError } from '../src/error.ts'
import { EchoFetch } from '../src/fetch.ts'
import type { EchoConfig, EchoRequest, EchoResponse } from '../src/types.ts'
import { EchoMethod } from '../src/types.ts'

import {
	expectFetchCalledWith,
	fetchMock,
	jsonInit,
	mockFetchJsonOnce,
	mockFetchOnce
} from './mock.ts'

class TestFetch extends EchoFetch {
	run = <T = unknown>(config: EchoConfig, request: EchoRequest) =>
		this.send<T>(config, request).then(res => {
			expectFetchCalledWith(request.url, request)
			return res
		})
}

const config: EchoConfig = { method: EchoMethod.GET, url: '/resource' }
const request: EchoRequest = {
	method: EchoMethod.GET,
	url: 'https://api.example.com/resource'
}

const echoFetch = new TestFetch()

describe('EchoFetch', () => {
	describe('request', () => {
		it('calls fetch with the url and the options of the request', async () => {
			mockFetchOnce('ok')

			await echoFetch.run(config, request)
		})
	})

	describe('successful response', () => {
		it('returns data, status, statusText, headers, config and request', async () => {
			mockFetchJsonOnce({ id: 1 }, jsonInit({ status: 200, statusText: 'OK' }))

			const response = await echoFetch.run(config, request)

			expect(response).toEqual({
				data: { id: 1 },
				status: 200,
				statusText: 'OK',
				headers: { 'content-type': 'application/json' },
				config,
				request
			} satisfies EchoResponse)
			expect(response.config).toBe(config)
			expect(response.request).toBe(request)
		})

		it('converts headers to a plain object with lowercase names', async () => {
			mockFetchOnce('ok', {
				headers: { 'Content-Type': 'text/plain', 'X-Custom': '1' }
			})

			const response = await echoFetch.run(config, request)

			expect(response.headers).toEqual({
				'content-type': 'text/plain',
				'x-custom': '1'
			})
		})

		it('parses data by Content-Type when responseType is not set', async () => {
			mockFetchOnce('hello', {
				headers: { 'content-type': 'text/plain' }
			})

			const response = await echoFetch.run(config, request)

			expect(response.data).toBe('hello')
		})

		it('parses data as request.responseType', async () => {
			mockFetchJsonOnce({ id: 1 })

			const response = await echoFetch.run(config, {
				...request,
				responseType: 'text'
			})

			expect(response.data).toBe(JSON.stringify({ id: 1 }))
		})

		it.each([
			{ status: 200, body: 'ok' },
			{ status: 201, body: 'ok' },
			{ status: 204, body: null }
		])('resolves for status $status', async ({ status, body }) => {
			mockFetchOnce(body, { status })

			const response = await echoFetch.run(config, request)

			expect(response.status).toBe(status)
		})

		it('returns null data for an empty body', async () => {
			mockFetchJsonOnce(null, { status: 200 })

			const response = await echoFetch.run(config, request)

			expect(response.data).toBeNull()
		})
	})

	describe('error response', () => {
		it.each([400, 401, 404, 500, 503])(
			'throws an EchoError for status %i',
			async status => {
				mockFetchJsonOnce({ message: 'Failed' }, { status })

				const reject = await echoFetch.run(config, request).catch(e => e)

				expect(reject).toBeInstanceOf(EchoError)
				expect(reject).toMatchObject({
					message: 'Failed',
					response: { status }
				})
			}
		)

		it('passes config, request and the parsed response to the error', async () => {
			mockFetchJsonOnce(
				{ message: 'Not found' },
				{ status: 404, statusText: 'Not Found' }
			)

			const reject = await echoFetch.run(config, request).catch(e => e)

			expect(reject).toBeInstanceOf(EchoError)
			expect(reject).toMatchObject({
				message: 'Not found',
				config,
				request,
				response: {
					data: { message: 'Not found' },
					status: 404,
					statusText: 'Not Found',
					headers: { 'content-type': 'application/json' },
					config,
					request
				}
			})
		})

		describe('message', () => {
			it.each([
				{
					name: 'the message of a JSON body',
					respond: () =>
						mockFetchJsonOnce(
							{ message: 'Not found' },
							{ status: 404, statusText: 'Not Found Text' }
						),
					expected: 'Not found'
				},
				{
					name: 'the joined messages of a JSON body (NestJS validation)',
					respond: () =>
						mockFetchJsonOnce(
							{
								statusCode: 400,
								message: ['a is required', 'b must be a number']
							},
							{ status: 400, statusText: 'Bad Request' }
						),
					expected: 'a is required, b must be a number'
				},
				{
					name: 'a text body',
					respond: () =>
						mockFetchOnce('Something broke', {
							status: 500,
							statusText: 'Internal Server Error',
							headers: { 'content-type': 'text/plain' }
						}),
					expected: 'Something broke'
				},
				{
					name: 'statusText for a JSON body without a message',
					respond: () =>
						mockFetchJsonOnce(
							{ error: 'Bad Request' },
							{ status: 400, statusText: 'Bad Request' }
						),
					expected: 'Bad Request'
				},
				{
					name: 'statusText for an empty body',
					respond: () =>
						mockFetchOnce(null, {
							status: 404,
							statusText: 'Not Found'
						}),
					expected: 'Not Found'
				},
				{
					name: 'statusText for a binary body',
					respond: () =>
						mockFetchOnce(new Uint8Array([1, 2, 3]), {
							status: 404,
							statusText: 'Not Found'
						}),
					expected: 'Not Found'
				},
				{
					name: 'the status code when there is no statusText and no message',
					respond: () => mockFetchOnce(null, { status: 502, statusText: '' }),
					expected: 'Request failed with status code 502'
				}
			])('uses $name', async ({ respond, expected }) => {
				respond()

				const reject = await echoFetch.run(config, request).catch(e => e)

				expect(reject).toBeInstanceOf(EchoError)
				expect(reject.message).toBe(expected)
			})

			it('uses statusText when responseType is "original"', async () => {
				mockFetchOnce('text', { status: 404, statusText: 'Not Found' })

				const reject = await echoFetch
					.run(config, {
						...request,
						responseType: 'original'
					})
					.catch(e => e)

				expect(reject).toBeInstanceOf(EchoError)
				expect(reject.message).toBe('Not Found')
			})

			it('uses statusText when the body cannot be parsed as responseType', async () => {
				vi.spyOn(console, 'warn').mockImplementation(() => {})
				mockFetchOnce('<html></html>', {
					status: 502,
					statusText: 'Bad Gateway'
				})

				const reject = await echoFetch
					.run(config, { ...request, responseType: 'json' })
					.catch(e => e)

				expect(reject).toBeInstanceOf(EchoError)
				expect(reject).toMatchObject({
					message: 'Bad Gateway',
					response: { data: null }
				})
			})
		})
	})

	describe('network error', () => {
		it('rethrows the error of fetch as is', async () => {
			const networkError = new TypeError('fetch failed')
			fetchMock.mockRejectedValueOnce(networkError)

			const reject = await echoFetch.run(config, request).catch(e => e)

			expect(reject).toBe(networkError)
			expect(reject).not.toBeInstanceOf(EchoError)
		})
	})
})
