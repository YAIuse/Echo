import { describe, expect, it } from 'vitest'

import { serializeBody } from '../../src/utils/serializeBody.ts'

describe('serializeBody', () => {
	describe('bodies that fetch accepts as is', () => {
		const formData = new FormData()
		formData.append('file', 'data')

		it.each([
			{ name: 'a string', body: 'test body' },
			{ name: 'an empty string', body: '' },
			{ name: 'FormData', body: formData },
			{ name: 'Blob', body: new Blob(['data']) },
			{ name: 'URLSearchParams', body: new URLSearchParams({ a: '1' }) },
			{ name: 'ReadableStream', body: new ReadableStream() },
			{ name: 'ArrayBuffer', body: new ArrayBuffer(8) },
			{ name: 'a typed array', body: new Uint8Array([1, 2, 3]) },
			{ name: 'DataView', body: new DataView(new ArrayBuffer(8)) }
		])('returns $name without changes', ({ body }) => {
			expect(serializeBody(body)).toBe(body)
		})
	})

	describe('missing body', () => {
		it.each([
			{ name: 'undefined', body: undefined },
			{ name: 'null (not the string "null")', body: null }
		])('returns $name without changes', ({ body }) => {
			expect(serializeBody(body)).toBe(body)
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
			}
		])('serializes $name', ({ body, expected }) => {
			expect(serializeBody(body)).toBe(expected)
		})
	})

	describe('values that JSON cannot represent', () => {
		it('throws a TypeError for a circular structure', () => {
			const body: Record<string, unknown> = {}
			body.self = body

			expect(() => serializeBody(body)).toThrow(TypeError)
		})

		it('throws a TypeError for a BigInt', () => {
			expect(() => serializeBody(10n)).toThrow(TypeError)
		})

		it('silently returns undefined for a function', () => {
			expect(serializeBody(() => 'test')).toBeUndefined()
		})
	})
})
