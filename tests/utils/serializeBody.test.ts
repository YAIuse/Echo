import { describe, expect, it } from 'vitest'

import { serializeBody } from '../../src/utils/serializeBody.ts'

describe('serializeBody', () => {
	describe('bodies that fetch accepts as is', () => {
		it.each([
			{ name: 'a string', body: 'test body' },
			{ name: 'an empty string', body: '' },
			{ name: 'FormData', body: new FormData() },
			{ name: 'Blob', body: new Blob(['data']) },
			{
				name: 'URLSearchParams',
				body: new URLSearchParams({ a: '1' })
			},
			{ name: 'ReadableStream', body: new ReadableStream() },
			{ name: 'ArrayBuffer', body: new ArrayBuffer(8) },
			{ name: 'a typed array', body: new Uint8Array([1, 2, 3]) },
			{ name: 'DataView', body: new DataView(new ArrayBuffer(8)) }
		])('preserves $name', ({ body }) => {
			expect(serializeBody(body)).toEqual({
				body,
				isJson: false
			})
		})
	})

	describe('missing body', () => {
		it.each([
			{ name: 'undefined', body: undefined },
			{ name: 'null', body: null }
		])('preserves $name', ({ body }) => {
			expect(serializeBody(body)).toEqual({
				body,
				isJson: false
			})
		})
	})

	describe('JSON serialization', () => {
		it.each([
			{
				name: 'an object',
				body: { key: 'value' },
				expected: '{"key":"value"}'
			},
			{
				name: 'a nested object',
				body: { a: { b: [1, 2] } },
				expected: '{"a":{"b":[1,2]}}'
			},
			{
				name: 'an array',
				body: [1, 'two', { three: 3 }],
				expected: '[1,"two",{"three":3}]'
			},
			{ name: 'a number', body: 123, expected: '123' },
			{ name: 'zero', body: 0, expected: '0' },
			{ name: 'true', body: true, expected: 'true' },
			{ name: 'false', body: false, expected: 'false' },
			{
				name: 'a Date',
				body: new Date(0),
				expected: '"1970-01-01T00:00:00.000Z"'
			},
			{ name: 'JSON null', body: { value: null }, expected: '{"value":null}' }
		])('serializes $name', ({ body, expected }) => {
			expect(serializeBody(body)).toEqual({
				body: expected,
				isJson: true
			})
		})

		it('supports an explicit JSON Content-Type', () => {
			expect(serializeBody({ key: 'value' }, 'application/json')).toEqual({
				body: '{"key":"value"}',
				isJson: true
			})
		})
	})

	describe('values that serialize to undefined', () => {
		it.each([
			{ name: 'a function', body: () => 'test' },
			{ name: 'a Symbol', body: Symbol('test') }
		])('returns an undefined body for $name', ({ body }) => {
			expect(serializeBody(body)).toEqual({
				body: undefined,
				isJson: false
			})
		})
	})

	describe('URL-encoded serialization', () => {
		it('serializes a plain object', () => {
			const result = serializeBody(
				{ a: '1', b: 'two' },
				'application/x-www-form-urlencoded'
			)

			expect(result.isJson).toBe(false)
			expect(result.body).toBeInstanceOf(URLSearchParams)
			expect([...(result.body as URLSearchParams)]).toEqual([
				['a', '1'],
				['b', 'two']
			])
		})

		it('supports Content-Type parameters', () => {
			const result = serializeBody(
				{ a: '1' },
				'application/x-www-form-urlencoded; charset=utf-8'
			)

			expect(result.body).toBeInstanceOf(URLSearchParams)
		})

		it('preserves a string body', () => {
			const body = 'a=1'

			expect(serializeBody(body, 'application/x-www-form-urlencoded')).toEqual({
				body,
				isJson: false
			})
		})
	})

	describe('FormData serialization', () => {
		it('serializes a plain object', () => {
			const result = serializeBody({ a: '1', b: 2 }, 'multipart/form-data')

			expect(result.isJson).toBe(false)
			expect(result.body).toBeInstanceOf(FormData)

			expect(Object.fromEntries(result.body as FormData)).toEqual({
				a: '1',
				b: '2'
			})
		})

		it('preserves Blob values', () => {
			const blob = new Blob(['data'], { type: 'text/plain' })

			const result = serializeBody({ file: blob }, 'multipart/form-data')
			const formData = result.body as FormData
			const file = formData.get('file')

			expect(file).toBeInstanceOf(File)
			expect(file).toBeInstanceOf(Blob)
			expect(file).not.toBe(blob)

			expect(file).toMatchObject({
				name: 'blob',
				type: 'text/plain',
				size: 4
			})
		})

		it('throws a TypeError for a non-plain object', () => {
			expect(() =>
				serializeBody(new Date(), 'application/x-www-form-urlencoded')
			).toThrow(TypeError)
		})
	})

	describe('serialization errors', () => {
		it('throws a TypeError for a circular structure', () => {
			const body: Record<string, unknown> = {}
			body.self = body

			try {
				serializeBody(body)
				expect.fail('Expected serialization to throw')
			} catch (error) {
				expect(error).toBeInstanceOf(TypeError)
				expect((error as TypeError).cause).toBeInstanceOf(TypeError)
			}
		})

		it('throws a TypeError for a BigInt', () => {
			expect(() => serializeBody(10n)).toThrow(TypeError)
		})

		it('preserves the original error as cause', () => {
			const body = {
				toJSON() {
					throw new Error('Serialization failed')
				}
			}

			expect(() => serializeBody(body)).toThrow(
				expect.objectContaining({
					name: 'TypeError',
					message: 'Failed to serialize request body: Serialization failed',
					cause: expect.objectContaining({
						message: 'Serialization failed'
					})
				})
			)
		})

		it('handles non-Error serialization failures', () => {
			const body = {
				toJSON() {
					throw 'Serialization failed'
				}
			}

			expect(() => serializeBody(body)).toThrow(
				expect.objectContaining({
					name: 'TypeError',
					message: 'Failed to serialize request body: Serialization failed',
					cause: 'Serialization failed'
				})
			)
		})
	})
})
