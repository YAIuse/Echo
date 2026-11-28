import { describe, expect, it } from 'vitest'

import {
	getMimeType,
	isPlainObject,
	iterateEntries,
	normalizeHeaders,
	stringifyValue,
	toURLSearchParams
} from '../../src/utils/helpers.ts'

describe('isPlainObject', () => {
	it.each([
		['plain object', {}],
		['object with properties', { a: 1 }],
		['null prototype', Object.create(null)]
	])('returns true for %s', (_, value) => {
		expect(isPlainObject(value)).toBe(true)
	})

	it.each([
		['null', null],
		['undefined', undefined],
		['string', 'value'],
		['number', 123],
		['boolean', true],
		['bigint', 123n],
		['symbol', Symbol()],
		['function', () => {}],
		['array', []],
		['date', new Date()],
		['regular expression', /test/],
		['map', new Map()],
		['set', new Set()],
		['class instance', new (class Example {})()]
	])('returns false for %s', (_, value) => {
		expect(isPlainObject(value)).toBe(false)
	})
})

describe('normalizeHeaders', () => {
	it('converts header names to lowercase', () => {
		expect(
			normalizeHeaders({
				'Content-Type': 'application/json',
				Authorization: 'Bearer token',
				ACCEPT: 'application/json'
			})
		).toEqual({
			'content-type': 'application/json',
			authorization: 'Bearer token',
			accept: 'application/json'
		})
	})

	it('preserves header values', () => {
		const headers = {
			'Content-Type': 'application/json',
			Authorization: 'Bearer token'
		}

		expect(normalizeHeaders(headers)).toEqual({
			'content-type': 'application/json',
			authorization: 'Bearer token'
		})
	})

	it('returns an empty object for empty headers', () => {
		expect(normalizeHeaders({})).toEqual({})
	})

	it('returns undefined when headers are undefined', () => {
		expect(normalizeHeaders()).toBeUndefined()
	})

	it('uses the last value when normalized names collide', () => {
		expect(
			normalizeHeaders({
				'Content-Type': 'application/json',
				'content-type': 'text/plain'
			})
		).toEqual({
			'content-type': 'text/plain'
		})
	})
})

describe('getMimeType', () => {
	it.each([
		['application/json', 'application/json'],
		['application/json; charset=utf-8', 'application/json'],
		['text/plain; charset=UTF-8', 'text/plain'],
		[' APPLICATION/JSON ; charset=utf-8 ', 'application/json'],
		['multipart/form-data; boundary=abc', 'multipart/form-data'],
		['IMAGE/PNG', 'image/png'],
		['', ''],
		['   ', ''],
		['; charset=utf-8', '']
	])('normalizes %s', (input, expected) => {
		expect(getMimeType(input)).toBe(expected)
	})

	it('returns an empty string for undefined', () => {
		expect(getMimeType()).toBe('')
	})

	it('returns an empty string for null', () => {
		expect(getMimeType(null)).toBe('')
	})
})

describe('stringifyValue', () => {
	it.each([
		['string', 'hello', 'hello'],
		['number', 123, '123'],
		['zero', 0, '0'],
		['negative number', -42, '-42'],
		['boolean true', true, 'true'],
		['boolean false', false, 'false'],
		['bigint', 123n, '123'],
		['negative bigint', -123n, '-123'],
		['date', new Date('2024-01-01T00:00:00.000Z'), '2024-01-01T00:00:00.000Z']
	])('converts %s to string', (key, value, expected) => {
		expect(stringifyValue(key, value)).toBe(expected)
	})

	it('throws for null', () => {
		expect(() => stringifyValue('key', null)).toThrow(
			'Unsupported value for "key": expected primitive or Date, got null'
		)
	})

	it.each([
		['undefined', undefined, 'undefined'],
		['symbol', Symbol('test'), 'symbol'],
		['function', () => {}, 'function'],
		['object', {}, 'object'],
		['array', [], 'object']
	])('throws for %s', (key, value, type) => {
		expect(() => stringifyValue(key, value)).toThrow(
			`Unsupported value for "${key}": expected primitive or Date, got ${type}`
		)
	})

	it('throws for invalid dates', () => {
		expect(() => stringifyValue('date', new Date('invalid'))).toThrow(
			RangeError
		)
	})

	it('preserves the provided key in error messages', () => {
		expect(() => stringifyValue('user.id', null)).toThrow(
			'Unsupported value for "user.id"'
		)
	})
})

describe('iterateEntries', () => {
	it('iterates over object entries', () => {
		const record = {
			name: 'John',
			age: 25
		}

		expect([...iterateEntries(record)]).toEqual([
			['name', 'John'],
			['age', 25]
		])
	})

	it('iterates over array values', () => {
		const record = {
			tag: ['typescript', 'javascript']
		}

		expect([...iterateEntries(record)]).toEqual([
			['tag', 'typescript'],
			['tag', 'javascript']
		])
	})

	it('skips null and undefined values', () => {
		const record = {
			a: null,
			b: undefined,
			c: 'value'
		}

		expect([...iterateEntries(record)]).toEqual([['c', 'value']])
	})

	it('skips null and undefined array items', () => {
		const record = {
			tag: ['typescript', null, undefined, 'javascript']
		}

		expect([...iterateEntries(record)]).toEqual([
			['tag', 'typescript'],
			['tag', 'javascript']
		])
	})

	it('preserves false, zero and empty strings', () => {
		const record = {
			a: false,
			b: 0,
			c: ''
		}

		expect([...iterateEntries(record)]).toEqual([
			['a', false],
			['b', 0],
			['c', '']
		])
	})

	it('preserves empty arrays as no entries', () => {
		expect([...iterateEntries({ tags: [] })]).toEqual([])
	})

	it('returns no entries for an empty object', () => {
		expect([...iterateEntries({})]).toEqual([])
	})

	it('ignores non-enumerable properties', () => {
		const record = {}

		Object.defineProperty(record, 'hidden', {
			value: 'secret',
			enumerable: false
		})

		expect([...iterateEntries(record)]).toEqual([])
	})

	it('does not iterate over inherited properties', () => {
		const prototype = { inherited: 'value' }
		const record = Object.assign(Object.create(prototype), {
			own: 'value'
		})

		expect([...iterateEntries(record)]).toEqual([['own', 'value']])
	})
})

describe('toURLSearchParams', () => {
	it('converts primitive values to URLSearchParams', () => {
		const result = toURLSearchParams({
			name: 'John',
			age: 25,
			active: true,
			id: 123n
		})

		expect(result.toString()).toBe('name=John&age=25&active=true&id=123')
	})

	it('supports multiple values for the same key', () => {
		const result = toURLSearchParams({
			tag: ['typescript', 'javascript']
		})

		expect(result.toString()).toBe('tag=typescript&tag=javascript')
	})

	it('serializes Date values to ISO strings', () => {
		const result = toURLSearchParams({
			createdAt: new Date('2024-01-01T00:00:00.000Z')
		})

		expect(result.get('createdAt')).toBe('2024-01-01T00:00:00.000Z')
	})

	it('skips null and undefined values', () => {
		const result = toURLSearchParams({
			a: null,
			b: undefined,
			c: 'value'
		})

		expect(result.toString()).toBe('c=value')
	})

	it('skips null and undefined array items', () => {
		const result = toURLSearchParams({
			tag: ['typescript', null, undefined, 'javascript']
		})

		expect(result.getAll('tag')).toEqual(['typescript', 'javascript'])
	})

	it('preserves false, zero and empty strings', () => {
		const result = toURLSearchParams({
			active: false,
			count: 0,
			search: ''
		})

		expect(result.get('active')).toBe('false')
		expect(result.get('count')).toBe('0')
		expect(result.get('search')).toBe('')
	})

	it('encodes special characters', () => {
		const result = toURLSearchParams({
			search: 'hello world',
			query: 'a&b=c'
		})

		expect(result.toString()).toBe('search=hello+world&query=a%26b%3Dc')
	})

	it('returns empty URLSearchParams for an empty object', () => {
		const result = toURLSearchParams({})

		expect(result).toBeInstanceOf(URLSearchParams)
		expect(result.toString()).toBe('')
	})

	it('throws for unsupported values', () => {
		expect(() =>
			toURLSearchParams({
				user: { id: 1 }
			})
		).toThrow(
			'Unsupported value for "user": expected primitive or Date, got object'
		)
	})

	it('throws for unsupported values inside arrays', () => {
		expect(() =>
			toURLSearchParams({
				items: ['valid', {}]
			})
		).toThrow(
			'Unsupported value for "items": expected primitive or Date, got object'
		)
	})
})
