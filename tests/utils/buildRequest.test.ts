import { describe, expect, it } from 'vitest'

import type { EchoConfig } from '../../src/types.ts'
import { EchoMethod } from '../../src/types.ts'
import { buildRequest } from '../../src/utils/buildRequest.ts'

const createConfig = (overrides: Partial<EchoConfig> = {}): EchoConfig => ({
	method: EchoMethod.GET,
	url: '/resource',
	...overrides
})

describe('buildRequest', () => {
	it('returns only method and url for a minimal config', () => {
		const request = buildRequest(createConfig())

		expect(request).toStrictEqual({ method: 'GET', url: '/resource' })
	})

	it('passes the other options through', () => {
		const { signal } = new AbortController()

		const request = buildRequest(
			createConfig({
				method: EchoMethod.POST,
				credentials: 'include',
				cache: 'no-store',
				responseType: 'json',
				signal
			})
		)

		expect(request).toStrictEqual({
			method: 'POST',
			url: '/resource',
			credentials: 'include',
			cache: 'no-store',
			responseType: 'json',
			signal
		})
	})

	describe('url', () => {
		it('builds the url from baseURL, url and params', () => {
			const request = buildRequest(
				createConfig({
					baseURL: 'https://example.com/api/',
					url: '/v1/resource/',
					params: { page: 2, tags: ['a', 'b'] }
				})
			)

			expect(request.url).toBe(
				'https://example.com/api/v1/resource/?page=2&tags=a&tags=b'
			)
		})

		it('does not pass baseURL and params to the request', () => {
			const request = buildRequest(
				createConfig({ baseURL: 'https://example.com', params: { page: 2 } })
			)

			expect(request).not.toHaveProperty('baseURL')
			expect(request).not.toHaveProperty('params')
		})
	})

	describe('body', () => {
		it('omits the body when it is undefined', () => {
			const request = buildRequest(createConfig({ body: undefined }))

			expect(request).not.toHaveProperty('body')
		})

		it('keeps a null body', () => {
			const request = buildRequest(createConfig({ body: null }))

			expect(request).toHaveProperty('body', null)
		})

		it('serializes a body that fetch does not accept to JSON', () => {
			const request = buildRequest(createConfig({ body: { key: 'value' } }))

			expect(request.body).toBe('{"key":"value"}')
		})

		it('passes a body that fetch accepts as is', () => {
			const body = new Blob(['data'])

			const request = buildRequest(createConfig({ body }))

			expect(request.body).toBe(body)
		})

		it('omits the body when serialization returns undefined', () => {
			const request = buildRequest(createConfig({ body: () => 'test' }))

			expect(request).not.toHaveProperty('body')
			expect(request).not.toHaveProperty('headers')
		})

		it('omits the body when toJSON returns undefined', () => {
			const body = { toJSON: () => undefined }

			const request = buildRequest(createConfig({ body }))

			expect(request).not.toHaveProperty('body')
			expect(request).not.toHaveProperty('headers')
		})
	})

	describe('headers', () => {
		const headers = {
			Authorization: 'token',
			'Content-Type': 'application/json'
		}

		// buildRequest приводит имена заголовков к нижнему регистру
		const normalizedHeaders = {
			authorization: 'token',
			'content-type': 'application/json'
		}

		it('copies the headers with lowercased names', () => {
			const request = buildRequest(createConfig({ headers }))

			expect(request.headers).toEqual(normalizedHeaders)
			expect(request.headers).not.toBe(headers)
		})

		it('does not add headers when none are set', () => {
			const request = buildRequest(createConfig({ body: new FormData() }))

			expect(request).not.toHaveProperty('headers')
		})

		it.each([
			{ name: 'an object', body: { a: 1 } },
			{ name: 'a string', body: 'text' },
			{ name: 'ArrayBuffer', body: new ArrayBuffer(8) },
			{ name: 'ReadableStream', body: new ReadableStream() },
			{ name: 'a Blob without a MIME type', body: new Blob(['data']) },
			{ name: 'null', body: null },
			{ name: 'no body', body: undefined }
		])('keeps Content-Type for $name', ({ body }) => {
			const request = buildRequest(createConfig({ headers, body }))

			expect(request.headers).toEqual(normalizedHeaders)
		})

		it('removes Content-Type for FormData', () => {
			const request = buildRequest(
				createConfig({
					headers: {
						Authorization: 'token',
						'Content-Type': 'multipart/form-data'
					},
					body: new FormData()
				})
			)

			expect(request.headers).toEqual({ authorization: 'token' })
		})

		it.each(['Content-Type', 'content-type', 'CONTENT-TYPE'])(
			'removes the "%s" header for FormData regardless of case',
			name => {
				const request = buildRequest(
					createConfig({
						headers: { [name]: 'multipart/form-data' },
						body: new FormData()
					})
				)

				expect(request).not.toHaveProperty('headers', expect.anything())
			}
		)

		it.each([
			{
				name: 'URLSearchParams',
				body: new URLSearchParams({ a: '1' })
			},
			{
				name: 'Blob with application/octet-stream',
				body: new Blob(['data'], { type: 'application/octet-stream' })
			}
		])('preserves the explicitly set Content-Type for $name', ({ body }) => {
			const request = buildRequest(createConfig({ headers, body }))

			expect(request.headers).toEqual(normalizedHeaders)
		})

		it('lets Fetch generate Content-Type from a Blob MIME type', () => {
			const body = new Blob(['data'], {
				type: 'application/octet-stream'
			})

			const config = buildRequest(
				createConfig({
					method: EchoMethod.POST,
					body
				})
			)

			expect(config).not.toHaveProperty('headers')

			const request = new Request('https://example.com', {
				method: config.method,
				body: config.body as BodyInit
			})

			expect(request.headers.get('content-type')).toBe(
				'application/octet-stream'
			)
		})

		describe('Content-Type for JSON bodies', () => {
			it.each([
				{ name: 'an object', body: { a: 1 } },
				{ name: 'an array', body: [1, 2] },
				{ name: 'a number', body: 5 }
			])('adds application/json for $name', ({ body }) => {
				const request = buildRequest(createConfig({ body }))

				expect(request.headers).toEqual({ 'content-type': 'application/json' })
			})

			it.each(['Content-Type', 'content-type', 'CONTENT-TYPE'])(
				'does not override the "%s" header set by the user',
				name => {
					const request = buildRequest(
						createConfig({
							headers: { [name]: 'application/vnd.api+json' },
							body: { a: 1 }
						})
					)

					expect(request.headers).toEqual({
						'content-type': 'application/vnd.api+json'
					})
				}
			)

			it.each([
				{ name: 'a string', body: 'text' },
				{ name: 'FormData', body: new FormData() },
				{ name: 'null', body: null }
			])('does not add Content-Type for $name', ({ body }) => {
				const request = buildRequest(createConfig({ body }))

				expect(request).not.toHaveProperty('headers')
			})
		})

		it('adds Content-Type while preserving other headers', () => {
			const request = buildRequest(
				createConfig({
					headers: { Authorization: 'token' },
					body: { a: 1 }
				})
			)

			expect(request.headers).toEqual({
				authorization: 'token',
				'content-type': 'application/json'
			})
		})
	})
})
