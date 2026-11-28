import { describe, expect, it } from 'vitest'

import type { EchoConfig } from '../../src/types.ts'
import { EchoMethod } from '../../src/types.ts'
import { buildRequest } from '../../src/utils/buildRequest.ts'
import { deepFreeze } from '../helpers.ts'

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
				'https://example.com/api/v1/resource?page=2&tags=a&tags=b'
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
	})

	describe('headers', () => {
		const headers = {
			Authorization: 'token',
			'Content-Type': 'application/json'
		}

		it('copies the headers', () => {
			const request = buildRequest(createConfig({ headers }))

			expect(request.headers).toEqual(headers)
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

			expect(request.headers).toEqual(headers)
		})

		it.each([
			{ name: 'FormData', body: new FormData() },
			{ name: 'URLSearchParams', body: new URLSearchParams({ a: '1' }) },
			{
				name: 'a Blob with a MIME type',
				body: new Blob(['data'], { type: 'application/octet-stream' })
			}
		])('removes Content-Type for $name', ({ body }) => {
			const request = buildRequest(createConfig({ headers, body }))

			expect(request.headers).toEqual({ Authorization: 'token' })
		})

		it.each(['Content-Type', 'content-type', 'CONTENT-TYPE'])(
			'removes the "%s" header regardless of case',
			name => {
				const request = buildRequest(
					createConfig({
						headers: { [name]: 'application/json' },
						body: new FormData()
					})
				)

				expect(request.headers).toEqual({})
			}
		)
	})

	describe('immutability', () => {
		const headers = {
			Authorization: 'token',
			'Content-Type': 'application/json'
		}

		it.each([
			{ name: 'a JSON body', body: { a: 1 } },
			{ name: 'FormData (Content-Type is removed)', body: new FormData() }
		])('does not mutate the config with $name', ({ body }) => {
			const config = deepFreeze(
				createConfig({ params: { page: 2 }, headers: { ...headers }, body })
			)

			expect(() => buildRequest(config)).not.toThrow()

			expect(config.headers).toEqual(headers)
			expect(config.params).toEqual({ page: 2 })
			expect(config.url).toBe('/resource')
			expect(config.body).toBe(body)
		})
	})
})
