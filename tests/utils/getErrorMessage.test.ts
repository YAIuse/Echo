import { describe, expect, expectTypeOf, it } from 'vitest'

import { getErrorMessage } from '../../src/utils/getErrorMessage.ts'

describe('getErrorMessage', () => {
	describe('error with a message', () => {
		it.each([
			{ name: 'a string', error: 'error', expected: 'error' },
			{ name: 'an Error', error: new Error('boom'), expected: 'boom' },
			{
				name: 'a TypeError',
				error: new TypeError('bad type'),
				expected: 'bad type'
			},
			{
				name: 'an object with a message',
				error: { message: 'error message' },
				expected: 'error message'
			}
		])('returns the message of $name', ({ error, expected }) => {
			expect(getErrorMessage(error)).toBe(expected)
		})

		it.each([
			{
				name: 'strings',
				message: ['email must be an email', 'name should not be empty'],
				expected: 'email must be an email, name should not be empty'
			},
			{
				name: 'strings and other values (only strings are kept)',
				message: ['first', 1, null, '', 'second'],
				expected: 'first, second'
			}
		])('joins a message array of $name', ({ message, expected }) => {
			expect(getErrorMessage({ message })).toBe(expected)
		})
	})

	describe('error without a usable message', () => {
		it.each([
			{ name: 'undefined', error: undefined },
			{ name: 'null', error: null },
			{ name: 'an empty string', error: '' },
			{ name: 'an Error with an empty message', error: new Error() },
			{ name: 'an object without a message', error: { code: 500 } },
			{ name: 'an object with an empty message', error: { message: '' } },
			{ name: 'an object with a non-string message', error: { message: 123 } },
			{ name: 'an object with an empty message array', error: { message: [] } },
			{
				name: 'an object with a message array without strings',
				error: { message: [1, null] }
			},
			{ name: 'a number', error: 404 },
			{ name: 'a boolean', error: false }
		])('returns the default message for $name', ({ error }) => {
			expect(getErrorMessage(error)).toBe('Unexpected error')
		})
	})

	describe('custom fallback', () => {
		it('returns the fallback when there is no usable message', () => {
			expect(getErrorMessage({ code: 500 }, 'Not Found')).toBe('Not Found')
		})

		it('ignores the fallback when there is a message', () => {
			expect(getErrorMessage('error', 'Not Found')).toBe('error')
		})
	})

	it('always returns a string', () => {
		expectTypeOf(getErrorMessage).returns.toEqualTypeOf<string>()
	})
})
