import { describe, expect, expectTypeOf, it } from 'vitest'

import type { EchoConfig, EchoCreateConfig } from '../../src/types.ts'
import { mergeConfig } from '../../src/utils/mergeConfig.ts'
import { deepFreeze } from '../helpers.ts'

class Point {
	x = 0
}

const mergeParams = (target: unknown, source: unknown) =>
	mergeConfig(
		{ params: target as EchoConfig['params'] },
		{ params: source as EchoConfig['params'] }
	).params as any

describe('mergeConfig', () => {
	describe('merging plain objects', () => {
		it.each([
			{
				name: 'merges flat objects, source wins on conflicts',
				target: { a: 1, b: 2 },
				source: { b: 3, c: 4 },
				expected: { a: 1, b: 3, c: 4 }
			},
			{
				name: 'merges nested objects recursively',
				target: { a: { b: 1 } },
				source: { a: { c: 2 } },
				expected: { a: { b: 1, c: 2 } }
			},
			{
				name: 'merges objects nested several levels deep',
				target: { a: { b: { c: 1, d: 1 } } },
				source: { a: { b: { d: 2, e: 3 } } },
				expected: { a: { b: { c: 1, d: 2, e: 3 } } }
			},
			{
				name: 'keeps keys that exist only in target or only in source',
				target: { a: { x: 1 }, b: 'target' },
				source: { a: { y: 2 }, c: 'source' },
				expected: { a: { x: 1, y: 2 }, b: 'target', c: 'source' }
			},
			{
				name: 'copies source when target is empty',
				target: {},
				source: { a: 1 },
				expected: { a: 1 }
			},
			{
				name: 'copies target when source is empty',
				target: { a: 1 },
				source: {},
				expected: { a: 1 }
			},
			{
				name: 'returns an empty object when both are empty',
				target: {},
				source: {},
				expected: {}
			},
			{
				name: 'merges nested objects while retaining unrelated properties',
				target: { a: { b: 1 }, c: { d: 2 } },
				source: { a: { e: 3 } },
				expected: { a: { b: 1, e: 3 }, c: { d: 2 } }
			}
		])('$name', ({ target, source, expected }) => {
			expect(mergeParams(target, source)).toEqual(expected)
		})

		it('treats objects with a null prototype as plain objects', () => {
			const target = Object.assign(Object.create(null), { x: 1 })
			const source = { y: 2 }

			expect(mergeParams({ a: target }, { a: source })).toEqual({
				a: { x: 1, y: 2 }
			})
		})

		it('merges two objects with null prototypes', () => {
			const target = Object.assign(Object.create(null), { x: 1 })
			const source = Object.assign(Object.create(null), { y: 2 })

			expect(mergeParams({ a: target }, { a: source })).toEqual({
				a: { x: 1, y: 2 }
			})
		})
	})

	describe('overriding values', () => {
		it.each([
			{
				name: 'replaces a primitive with an object',
				target: { a: 1 },
				source: { a: { b: 2 } },
				expected: { a: { b: 2 } }
			},
			{
				name: 'replaces an object with a primitive',
				target: { a: { b: 1 } },
				source: { a: 1 },
				expected: { a: 1 }
			},
			{
				name: 'replaces an object with null',
				target: { a: { b: 1 } },
				source: { a: null },
				expected: { a: null }
			},
			{
				name: 'replaces null with an object',
				target: { a: null },
				source: { a: { b: 2 } },
				expected: { a: { b: 2 } }
			},
			{
				name: 'replaces an object with an array',
				target: { a: { b: 1 } },
				source: { a: [1] },
				expected: { a: [1] }
			},
			{
				name: 'replaces an array with an object',
				target: { a: [1] },
				source: { a: { b: 2 } },
				expected: { a: { b: 2 } }
			},
			{
				name: 'replaces arrays instead of merging them',
				target: { a: [1, 2] },
				source: { a: [3] },
				expected: { a: [3] }
			},
			{
				name: 'replaces an array with null',
				target: { a: [1, 2] },
				source: { a: null },
				expected: { a: null }
			},
			{
				name: 'replaces null with an array',
				target: { a: null },
				source: { a: [1, 2] },
				expected: { a: [1, 2] }
			}
		])('$name', ({ target, source, expected }) => {
			expect(mergeParams(target, source)).toEqual(expected)
		})

		it('keeps the target value when source is undefined', () => {
			expect(mergeParams({ a: 1, b: 2 }, { a: undefined })).toStrictEqual({
				a: 1,
				b: 2
			})
		})

		it('does not add a property when source value is undefined', () => {
			const result = mergeParams({}, { a: undefined })

			expect(Object.hasOwn(result, 'a')).toBe(false)
		})

		it('ignores undefined in nested source objects', () => {
			expect(
				mergeParams({ a: { b: 1, c: 2 } }, { a: { b: undefined, d: 3 } })
			).toEqual({ a: { b: 1, c: 2, d: 3 } })
		})

		it('does not replace a nested object when source is undefined', () => {
			expect(
				mergeParams({ a: { b: { c: 1 } } }, { a: { b: undefined } })
			).toEqual({ a: { b: { c: 1 } } })
		})
	})

	describe('arrays', () => {
		it('clones arrays from target', () => {
			const array = [{ a: 1 }]

			const result = mergeParams({ a: array }, {})

			expect(result).toEqual({ a: array })
			expect(result.a).not.toBe(array)
			expect(result.a[0]).not.toBe(array[0])
		})

		it('clones arrays from source', () => {
			const array = [{ a: 1 }]

			const result = mergeParams({}, { a: array })

			expect(result).toEqual({ a: array })
			expect(result.a).not.toBe(array)
			expect(result.a[0]).not.toBe(array[0])
		})

		it('clones nested arrays recursively', () => {
			const array = [[{ a: 1 }]]

			const result = mergeParams({}, { a: array })

			expect(result).toEqual({ a: array })
			expect(result.a).not.toBe(array)
			expect(result.a[0]).not.toBe(array[0])
			expect(result.a[0][0]).not.toBe(array[0]?.[0])
		})

		it('preserves non-plain values inside cloned arrays', () => {
			const point = new Point()
			const array = [point]

			const result = mergeParams({}, { a: array })

			expect(result.a).not.toBe(array)
			expect(result.a[0]).toBe(point)
		})

		it('does not leak nested array changes into source', () => {
			const source = { a: [[{ b: 1 }]] }

			const result = mergeParams({}, source)
			result.a[0][0].b = 2

			expect(source.a[0]?.[0]?.b).toBe(1)
		})
	})

	describe('non-plain values', () => {
		const nonPlainValues = {
			function: () => 'test',
			Set: new Set([1]),
			Map: new Map([['a', 1]]),
			Date: new Date(0),
			'class instance': new Point()
		}

		it.each(Object.entries(nonPlainValues))(
			'keeps %s from target by reference',
			(_name, value) => {
				expect(mergeParams({ a: value }, {}).a).toBe(value)
			}
		)

		it.each(Object.entries(nonPlainValues))(
			'takes %s from source by reference',
			(_name, value) => {
				expect(mergeParams({}, { a: value }).a).toBe(value)
			}
		)

		it('does not merge a class instance with a plain object', () => {
			const result = mergeParams({ a: new Point() }, { a: { y: 2 } })

			expect(result.a).toEqual({ y: 2 })
			expect(result.a).not.toBeInstanceOf(Point)
		})

		it('does not merge a plain object with a class instance', () => {
			const point = new Point()

			const result = mergeParams({ a: { y: 2 } }, { a: point })

			expect(result.a).toBe(point)
		})

		it('does not merge two class instances', () => {
			const target = new Point()
			const source = new Point()
			source.x = 10

			const result = mergeParams({ a: target }, { a: source })

			expect(result.a).toBe(source)
			expect(result.a).not.toBe(target)
		})

		it('preserves a Date instance nested inside a plain object', () => {
			const date = new Date(0)

			const result = mergeParams({}, { a: { date } })

			expect(result.a.date).toBe(date)
		})
	})

	describe('body', () => {
		it('keeps the target body when source body is undefined', () => {
			const body = new FormData()

			const target = { body } as EchoConfig
			const source = { body: undefined } as EchoConfig

			const result = mergeConfig(target, source)

			expect(result.body).toBe(body)
		})

		it('uses the source body when it is defined', () => {
			const target = { body: 'target' } as EchoConfig
			const source = { body: 'source' } as EchoConfig

			const result = mergeConfig(target, source)

			expect(result.body).toBe('source')
		})

		it('allows source body to explicitly override target body with null', () => {
			const target = { body: 'target' } as EchoConfig
			const source = { body: null } as EchoConfig

			const result = mergeConfig(target, source)

			expect(result.body).toBeNull()
		})

		it('preserves FormData body reference from source', () => {
			const body = new FormData()
			body.append('key', 'value')

			const result = mergeConfig({} as EchoConfig, { body } as EchoConfig)

			expect(result.body).toBe(body)
		})

		it('preserves ReadableStream body reference from source', () => {
			const body = new ReadableStream()

			const result = mergeConfig({} as EchoConfig, { body } as EchoConfig)

			expect(result.body).toBe(body)
		})
	})

	describe('headers', () => {
		it('normalizes target headers', () => {
			const result = mergeConfig(
				{ headers: { 'X-Custom-Header': 'target' } },
				{}
			)

			expect(result.headers).toEqual({
				'x-custom-header': 'target'
			})
		})

		it('normalizes source headers', () => {
			const result = mergeConfig(
				{},
				{ headers: { 'X-Custom-Header': 'source' } }
			)

			expect(result.headers).toEqual({
				'x-custom-header': 'source'
			})
		})

		it('merges normalized headers', () => {
			const result = mergeConfig(
				{
					headers: {
						'X-Target': 'target',
						'X-Shared': 'target'
					}
				},
				{
					headers: {
						'X-Source': 'source',
						'X-Shared': 'source'
					}
				}
			)

			expect(result.headers).toEqual({
				'x-target': 'target',
				'x-source': 'source',
				'x-shared': 'source'
			})
		})

		it('does not mutate target headers', () => {
			const headers = { 'X-Custom': 'target' }

			mergeConfig({ headers }, {})

			expect(headers).toEqual({ 'X-Custom': 'target' })
		})

		it('does not mutate source headers', () => {
			const headers = { 'X-Custom': 'source' }

			mergeConfig({}, { headers })

			expect(headers).toEqual({ 'X-Custom': 'source' })
		})
	})

	describe('isolation of inputs and result', () => {
		it('does not mutate target and source', () => {
			const target = deepFreeze({
				params: { a: { b: 1 }, list: [1] }
			})

			const source = deepFreeze({
				params: { a: { c: 2 }, d: { e: 3 } }
			})

			expect(() => mergeConfig(target, source)).not.toThrow()

			expect(target.params).toEqual({
				a: { b: 1 },
				list: [1]
			})

			expect(source.params).toEqual({
				a: { c: 2 },
				d: { e: 3 }
			})
		})

		it('returns a new configuration object', () => {
			const target = { timeout: 1000 }
			const source = { credentials: 'include' as const }

			const result = mergeConfig(target, source)

			expect(result).not.toBe(target)
			expect(result).not.toBe(source)
		})

		it('copies nested plain objects of target', () => {
			const target = { params: { a: { b: 1 } } }

			const result = mergeConfig(target, {})

			expect(result.params).not.toBe(target.params)

			if (result.params instanceof URLSearchParams || !result.params) {
				throw new Error('Expected object params')
			}

			expect(result.params.a).not.toBe(target.params.a)
		})

		it('copies nested plain objects of source', () => {
			const source = { params: { a: { b: { c: 1 } } } }

			const result = mergeConfig({}, source)

			expect(result.params).not.toBe(source.params)
			expect(result.params?.a).not.toBe(source.params.a)
			expect(result.params?.a.b).not.toBe(source.params.a.b)
		})

		it('does not leak changes of the result into target and source', () => {
			const target = {
				params: { a: { b: { c: 1 } } }
			}

			const source = {
				params: { a: { z: { w: 1 } }, x: { y: 1 } }
			}

			const result = mergeConfig(target, source)

			const params = result.params as Record<string, any>

			params.a.b.c = 2
			params.a.z.w = 2
			params.x.y = 2

			expect(target.params.a.b.c).toBe(1)
			expect(source.params.a.z.w).toBe(1)
			expect(source.params.x.y).toBe(1)
		})

		it('does not leak changes of the result array into target', () => {
			const target = { params: { a: [{ b: 1 }] } }

			const result = mergeConfig(target, {})
			const params = result.params as Record<string, any>

			params.a[0].b = 2

			expect(target.params.a[0]?.b).toBe(1)
		})

		it('does not leak changes of the result array into source', () => {
			const source = { params: { a: [{ b: 1 }] } }

			const result = mergeConfig({}, source)
			const params = result.params as Record<string, any>

			params.a[0].b = 2

			expect(source.params.a[0]?.b).toBe(1)
		})
	})

	describe('prototype pollution', () => {
		const pollutedKey = 'polluted'

		it('ignores the "__proto__" key of source', () => {
			const source = JSON.parse(
				`{"__proto__": {"${pollutedKey}": true}, "safe": 1}`
			)

			const result = mergeParams({}, source)

			expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
			expect(result).not.toHaveProperty(pollutedKey)
			expect(result).toEqual({ safe: 1 })
			expect({}).not.toHaveProperty(pollutedKey)
		})

		it('ignores the "__proto__" key of target', () => {
			const target = JSON.parse(
				`{"__proto__": {"${pollutedKey}": true}, "safe": 1}`
			)

			const result = mergeParams(target, {})

			expect(Object.hasOwn(result, '__proto__')).toBe(false)
			expect(result).not.toHaveProperty(pollutedKey)
			expect(result).toEqual({ safe: 1 })
			expect({}).not.toHaveProperty(pollutedKey)
		})

		it('ignores a nested "__proto__" key of source', () => {
			const source = JSON.parse(
				`{"a": {"__proto__": {"${pollutedKey}": true}}}`
			)

			const result = mergeParams({ a: {} }, source)

			expect(result.a).not.toHaveProperty(pollutedKey)
			expect({}).not.toHaveProperty(pollutedKey)
		})

		it('ignores a nested "__proto__" key in source objects that are copied', () => {
			const source = JSON.parse(
				`{"a": {"__proto__": {"${pollutedKey}": true}, "safe": 1}}`
			)

			const result = mergeParams({}, source)

			expect(result).toEqual({ a: { safe: 1 } })
			expect(Object.hasOwn(result.a, '__proto__')).toBe(false)
			expect({}).not.toHaveProperty(pollutedKey)
		})

		it('ignores a nested "__proto__" key in target objects that are copied', () => {
			const target = JSON.parse(
				`{"a": {"__proto__": {"${pollutedKey}": true}, "safe": 1}}`
			)

			const result = mergeParams(target, {})

			expect(result).toEqual({ a: { safe: 1 } })
			expect(Object.hasOwn(result.a, '__proto__')).toBe(false)
			expect({}).not.toHaveProperty(pollutedKey)
		})

		it('does not pollute prototypes when merging nested objects', () => {
			const target = JSON.parse('{"a": {"safe": 1}}')
			const source = JSON.parse(
				`{"a": {"__proto__": {"${pollutedKey}": true}, "other": 2}}`
			)

			const result = mergeParams(target, source)

			expect(result.a).toEqual({ safe: 1, other: 2 })
			expect(Object.getPrototypeOf(result.a)).toBe(Object.prototype)
			expect({}).not.toHaveProperty(pollutedKey)
		})
	})

	describe('types', () => {
		it('preserves configuration option types', () => {
			const result = mergeConfig(
				{ timeout: 1000 },
				{
					responseType: 'json' as const,
					credentials: 'include' as const
				}
			)

			expectTypeOf(result.timeout).toEqualTypeOf<number | undefined>()
			expectTypeOf(result.responseType).toEqualTypeOf<'json'>()
			expectTypeOf(result.credentials).toEqualTypeOf<'include'>()
		})

		it('accepts EchoCreateConfig', () => {
			const config: EchoCreateConfig = {
				timeout: 1000,
				headers: { Accept: 'application/json' }
			}

			expect(() => mergeConfig(config, {})).not.toThrow()
		})

		it('preserves target configuration options', () => {
			const result = mergeConfig(
				{ timeout: 1000 },
				{ credentials: 'include' as const }
			)

			expectTypeOf(result.timeout).toEqualTypeOf<number | undefined>()
			expectTypeOf(result.credentials).toEqualTypeOf<'include'>()
		})

		it('accepts explicit null in body', () => {
			const result = mergeConfig(
				{ body: 'value' } as EchoConfig,
				{ body: null } as EchoConfig
			)

			expect(result.body).toBeNull()
		})
	})
})
