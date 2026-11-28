import type { MockInstance } from 'vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EchoResponseType } from '../../src/types.ts'
import { parseResponse } from '../../src/utils/parseResponse.ts'

type ResponseOptions = {
	status?: number
	contentType?: string
	headers?: Record<string, string>
}

const createResponse = (
	body: BodyInit | null,
	{ status = 200, contentType, headers }: ResponseOptions = {}
) =>
	new Response(body, {
		status,
		headers: {
			...(contentType && { 'content-type': contentType }),
			...headers
		}
	})

const readBytes = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)]

const mockWarn = () => vi.spyOn(console, 'warn').mockImplementation(() => {})

describe('parseResponse', () => {
	describe('automatic parsing (responseType is not set)', () => {
		it.each([
			{ name: 'application/json', contentType: 'application/json' },
			{
				name: 'application/json with parameters',
				contentType: 'application/json; charset=utf-8'
			},
			{ name: 'an uppercase JSON type', contentType: 'APPLICATION/JSON' },
			{
				name: 'application/problem+json',
				contentType: 'application/problem+json'
			},
			{
				name: 'application/vnd.api+json',
				contentType: 'application/vnd.api+json'
			}
		])('parses $name as JSON', async ({ contentType }) => {
			const response = createResponse('{"id":1}', { contentType })

			expect(await parseResponse(response)).toEqual({ id: 1 })
		})

		it.each([
			{ name: 'text/plain', contentType: 'text/plain' },
			{
				name: 'text/html with parameters',
				contentType: 'text/html; charset=utf-8'
			},
			{ name: 'text/csv', contentType: 'text/csv' },
			{ name: 'application/xml', contentType: 'application/xml' },
			{ name: 'application/atom+xml', contentType: 'application/atom+xml' }
		])('parses $name as text', async ({ contentType }) => {
			const response = createResponse('{"id":1}', { contentType })

			expect(await parseResponse(response)).toBe('{"id":1}')
		})

		it('parses application/x-www-form-urlencoded as FormData', async () => {
			const response = createResponse('a=1&b=2', {
				contentType: 'application/x-www-form-urlencoded'
			})

			const result = await parseResponse(response)

			expect(result).toBeInstanceOf(FormData)
			expect(Object.fromEntries(result)).toEqual({ a: '1', b: '2' })
		})

		it('parses multipart/form-data as FormData', async () => {
			const body = new FormData()
			body.append('a', '1')

			const result = await parseResponse(new Response(body))

			expect(result).toBeInstanceOf(FormData)
			expect(result.get('a')).toBe('1')
		})

		it.each([
			{
				name: 'application/octet-stream',
				contentType: 'application/octet-stream'
			},
			{ name: 'image/png', contentType: 'image/png' },
			{ name: 'an unknown type', contentType: 'unknown/type' },
			{ name: 'a missing Content-Type', contentType: undefined }
		])('parses $name as Blob', async ({ contentType }) => {
			const response = createResponse(new Uint8Array([1, 2, 3]), {
				contentType
			})

			const result = await parseResponse(response)

			expect(result).toBeInstanceOf(Blob)
			expect(readBytes(await result.arrayBuffer())).toEqual([1, 2, 3])
		})

		describe('empty body', () => {
			it.each<{
				name: string
				status: number
				body: string | null
				headers: Record<string, string>
			}>([
				{ name: 'status 204', status: 204, body: null, headers: {} },
				{ name: 'status 205', status: 205, body: null, headers: {} },
				{
					name: 'Content-Length: 0',
					status: 200,
					body: '',
					headers: { 'content-length': '0' }
				}
			])('returns null for $name', async ({ status, body, headers }) => {
				const response = createResponse(body, {
					status,
					contentType: 'text/plain',
					headers
				})

				expect(await parseResponse(response)).toBeNull()
			})
		})

		describe('body that cannot be parsed', () => {
			it.each([
				{ name: 'invalid JSON', body: '{invalid', expected: '{invalid' },
				{
					name: 'an empty body without Content-Length',
					body: '',
					expected: null
				}
			])('returns null for $name', async ({ body, expected }) => {
				const response = createResponse(body, {
					contentType: 'application/json'
				})

				expect(await parseResponse(response)).toBe(expected)
			})

			it('throws a TypeError when the body has already been read', async () => {
				const response = createResponse('text', { contentType: 'text/plain' })
				await response.text()

				await expect(parseResponse(response)).rejects.toBeInstanceOf(TypeError)
			})

			it('does not warn about it', async () => {
				const warn = mockWarn()

				await parseResponse(
					createResponse('{invalid', { contentType: 'application/json' })
				)

				expect(warn).not.toHaveBeenCalled()
			})
		})
	})

	describe('explicit responseType', () => {
		it.each([
			{
				name: EchoResponseType.JSON,
				body: '{"id":1}',
				assert: (result: unknown) => expect(result).toEqual({ id: 1 })
			},
			{
				name: EchoResponseType.TEXT,
				body: '{"id":1}',
				assert: (result: unknown) => expect(result).toBe('{"id":1}')
			},
			{
				name: EchoResponseType.ARRAY_BUFFER,
				body: new Uint8Array([1, 2, 3]),
				assert: (result: unknown) => {
					expect(result).toBeInstanceOf(ArrayBuffer)
					expect(readBytes(result as ArrayBuffer)).toEqual([1, 2, 3])
				}
			},
			{
				name: EchoResponseType.BLOB,
				body: new Uint8Array([1, 2, 3]),
				assert: async (result: unknown) => {
					const blob = result as Blob

					expect(blob).toBeInstanceOf(Blob)
					expect(blob.type).toBe('application/pdf')
					expect(readBytes(await blob.arrayBuffer())).toEqual([1, 2, 3])
				}
			}
		])('reads the body as $name', async ({ name, body, assert }) => {
			const response = createResponse(body, { contentType: 'application/pdf' })

			await assert(await parseResponse(response, name))
		})

		it('reads the body as formData', async () => {
			const body = new FormData()
			body.append('a', '1')

			const result = await parseResponse(
				new Response(body),
				EchoResponseType.FORM_DATA
			)

			expect(result).toBeInstanceOf(FormData)
			expect(result.get('a')).toBe('1')
		})

		describe('without reading the body', () => {
			it('returns the original response for "original"', async () => {
				const response = createResponse('text')

				const result = await parseResponse(response, EchoResponseType.ORIGINAL)

				expect(result).toBe(response)
				expect(response.bodyUsed).toBe(false)
			})

			it('returns the body stream for "stream"', async () => {
				const response = createResponse('text')

				const result = await parseResponse(response, EchoResponseType.STREAM)

				expect(result).toBe(response.body)
				expect(response.bodyUsed).toBe(false)
			})

			it('returns null for "stream" when the response has no body', async () => {
				const response = createResponse(null, { status: 204 })

				expect(
					await parseResponse(response, EchoResponseType.STREAM)
				).toBeNull()
			})
		})

		describe('body that cannot be parsed', () => {
			let warn: MockInstance<typeof console.warn>

			beforeEach(() => {
				warn = mockWarn()
			})

			afterEach(() => {
				warn.mockRestore()
			})

			it('throws a SyntaxError for invalid JSON', async () => {
				const response = createResponse('{invalid', {
					contentType: 'text/plain'
				})

				const result = await parseResponse(
					response,
					EchoResponseType.JSON
				).catch(e => e)

				expect(result).toBeInstanceOf(SyntaxError)
				expect(warn).not.toHaveBeenCalled()
			})

			it('returns null for an empty body without warning', async () => {
				const response = createResponse('', {
					contentType: 'text/plain'
				})

				const result = await parseResponse(response, EchoResponseType.JSON)

				expect(result).toBeNull()
				expect(warn).not.toHaveBeenCalled()
			})

			it('does not warn when the body is parsed successfully', async () => {
				await parseResponse(createResponse('{"id":1}'), EchoResponseType.JSON)

				expect(warn).not.toHaveBeenCalled()
			})
		})

		describe('errors that are thrown', () => {
			it('throws a TypeError when the body has already been read', async () => {
				const response = createResponse('{"id":1}')
				await response.text()

				await expect(
					parseResponse(response, EchoResponseType.JSON)
				).rejects.toBeInstanceOf(TypeError)
			})

			it('throws a TypeError for formData with a non-form Content-Type', async () => {
				const response = createResponse('text', { contentType: 'text/plain' })

				await expect(
					parseResponse(response, EchoResponseType.FORM_DATA)
				).rejects.toBeInstanceOf(TypeError)
			})

			it('throws a TypeError for an unsupported responseType', async () => {
				const response = createResponse('text')

				await expect(
					parseResponse(response, 'xml' as EchoResponseType)
				).rejects.toMatchObject({
					name: 'TypeError',
					message: 'Unsupported responseType: xml'
				})
			})
		})
	})
})
