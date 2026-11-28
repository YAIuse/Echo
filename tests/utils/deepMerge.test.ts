import { describe, expect, expectTypeOf, it } from 'vitest'

import { deepMerge } from '../../src/utils/deepMerge.ts'
import { deepFreeze } from '../helpers.ts'

type PlainObject = Record<string, unknown>

type MergeCase = {
	name: string
	target: PlainObject
	source: PlainObject
	expected: PlainObject
}

class Point {
	x = 0
}

describe('deepMerge', () => {
	describe('merging plain objects', () => {
		it.each<MergeCase>([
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
			}
		])('$name', ({ target, source, expected }) => {
			expect(deepMerge(target, source)).toEqual(expected)
		})

		it('treats objects with a null prototype as plain objects', () => {
			const target = { a: Object.assign(Object.create(null), { x: 1 }) }

			const result = deepMerge(target, { a: { y: 2 } })

			expect(result.a).toEqual({ x: 1, y: 2 })
		})
	})

	describe('overriding values', () => {
		it.each<MergeCase>([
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
				source: { a: { b: 1 } },
				expected: { a: { b: 1 } }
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
				source: { a: { b: 1 } },
				expected: { a: { b: 1 } }
			},
			{
				name: 'replaces arrays instead of merging them',
				target: { a: [1, 2] },
				source: { a: [3] },
				expected: { a: [3] }
			}
		])('$name', ({ target, source, expected }) => {
			expect(deepMerge(target, source)).toEqual(expected)
		})

		it('lets undefined in source override the target value', () => {
			const result = deepMerge({ a: 1, b: 2 }, { a: undefined })

			expect(result).toStrictEqual({ a: undefined, b: 2 })
		})
	})

	describe('non-plain values', () => {
		const nonPlainValues = {
			function: () => 'test',
			array: [{ a: 1 }],
			Set: new Set([1]),
			Map: new Map([['a', 1]]),
			Date: new Date(0),
			'class instance': new Point()
		}

		it.each(Object.entries(nonPlainValues))(
			'keeps %s from target by reference',
			(_name, value) => {
				expect(deepMerge({ a: value }, {}).a).toBe(value)
			}
		)

		it.each(Object.entries(nonPlainValues))(
			'takes %s from source by reference',
			(_name, value) => {
				expect(deepMerge({}, { a: value }).a).toBe(value)
			}
		)

		it('does not merge a class instance with a plain object', () => {
			const result = deepMerge({ a: new Point() }, { a: { y: 2 } })

			expect(result.a).toEqual({ y: 2 })
			expect(result.a).not.toBeInstanceOf(Point)
		})

		it('does not merge a plain object with a class instance', () => {
			const point = new Point()

			const result = deepMerge({ a: { y: 2 } }, { a: point })

			expect(result.a).toBe(point)
		})
	})

	describe('isolation of inputs and result', () => {
		it('does not mutate target and source', () => {
			const target = deepFreeze({ a: { b: 1 }, list: [1] })
			const source = deepFreeze({ a: { c: 2 }, d: { e: 3 } })

			expect(() => deepMerge(target, source)).not.toThrow()

			expect(target).toEqual({ a: { b: 1 }, list: [1] })
			expect(source).toEqual({ a: { c: 2 }, d: { e: 3 } })
		})

		it('does not mutate a target that is not a plain object', () => {
			const target = new Point()

			const result = deepMerge(target, { y: 2 })

			expect(result).toEqual({ x: 0, y: 2 })
			expect(target).toEqual({ x: 0 })
		})

		it('returns a new object', () => {
			const target = { a: 1 }
			const source = { b: 2 }

			const result = deepMerge(target, source)

			expect(result).not.toBe(target)
			expect(result).not.toBe(source)
		})

		it('copies nested plain objects of target', () => {
			const target = { a: { b: 1 } }

			const result = deepMerge(target, {})

			expect(result.a).not.toBe(target.a)
		})

		it('copies nested plain objects of source', () => {
			const source = { a: { b: { c: 1 } } }

			const result = deepMerge({}, source)

			expect(result.a).not.toBe(source.a)
			expect(result.a.b).not.toBe(source.a.b)
		})

		it('does not leak changes of the result into target and source', () => {
			const target = { a: { b: { c: 1 } } }
			const source = { a: { z: { w: 1 } }, x: { y: 1 } }

			const result = deepMerge(target, source)
			result.a.b.c = 2
			result.a.z.w = 2
			result.x.y = 2

			expect(target).toEqual({ a: { b: { c: 1 } } })
			expect(source).toEqual({ a: { z: { w: 1 } }, x: { y: 1 } })
		})
	})

	describe('prototype pollution', () => {
		const pollutedKey = 'polluted'

		it('ignores the "__proto__" key of source', () => {
			const source = JSON.parse(
				`{"__proto__": {"${pollutedKey}": true}, "safe": 1}`
			)

			const result = deepMerge({}, source)

			expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
			expect(result).not.toHaveProperty(pollutedKey)
			expect(result).toEqual({ safe: 1 })
			expect({}).not.toHaveProperty(pollutedKey)
		})

		it('ignores the "__proto__" key of target', () => {
			const target = JSON.parse(
				`{"__proto__": {"${pollutedKey}": true}, "safe": 1}`
			)

			const result = deepMerge(target, {})

			expect(Object.hasOwn(result, '__proto__')).toBe(false)
			expect(result).not.toHaveProperty(pollutedKey)
			expect(result).toEqual({ safe: 1 })
		})

		it('ignores a nested "__proto__" key of source', () => {
			const source = JSON.parse(
				`{"a": {"__proto__": {"${pollutedKey}": true}}}`
			)

			const result = deepMerge({ a: {} }, source)

			expect(result.a).not.toHaveProperty(pollutedKey)
			expect({}).not.toHaveProperty(pollutedKey)
		})

		it('ignores a nested "__proto__" key in source objects that are copied', () => {
			const source = JSON.parse(
				`{"a": {"__proto__": {"${pollutedKey}": true}, "safe": 1}}`
			)

			const result = deepMerge({}, source)

			expect(result).toEqual({ a: { safe: 1 } })
			expect(Object.hasOwn(result.a, '__proto__')).toBe(false)
			expect({}).not.toHaveProperty(pollutedKey)
		})
	})

	describe('types', () => {
		it('infers the merged type', () => {
			const result = deepMerge(
				{ a: 1, b: { c: 1 }, f: 'target' },
				{ b: { d: 'x' }, e: true }
			)

			expectTypeOf(result).toEqualTypeOf<{
				a: number
				b: { c: number; d: string }
				f: string
				e: boolean
			}>()
		})

		it('uses the source type when it replaces the target value', () => {
			const result = deepMerge({ a: { b: 1 } }, { a: 'text' })

			expectTypeOf(result).toEqualTypeOf<{ a: string }>()
		})

		it('accepts interfaces', () => {
			interface Config {
				timeout: number
			}
			const config: Config = { timeout: 1 }

			expectTypeOf(deepMerge(config, { retries: 2 })).toHaveProperty('timeout')
		})
	})
})
