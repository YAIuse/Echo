import { describe, expect, expectTypeOf, it } from 'vitest'

import { EchoError, getErrorCode, isEchoError } from '../src/error.ts'
import {
	type EchoConfig,
	EchoErrorCode,
	type EchoRequest,
	type EchoResponse
} from '../src/types.ts'

const config: EchoConfig = {
	method: 'GET',
	url: 'https://api.example.com/api'
}
const request: EchoRequest = {
	method: 'GET',
	url: 'https://api.example.com/api'
}
const response: EchoResponse = {
	status: 200,
	data: { success: true },
	statusText: 'OK',
	headers: { 'content-type': 'application/json' },
	config,
	request
}

const createError = () => new EchoError('Test error', config, request, response)

describe('EchoError', () => {
	it('stores the message, config, request and response', () => {
		const error = createError()

		expect(error.message).toBe('Test error')
		expect(error.config).toBe(config)
		expect(error.request).toBe(request)
		expect(error.response).toBe(response)
	})

	it('does not require a response', () => {
		const error = new EchoError('Test error', config, request)

		expect(error.response).toBeUndefined()
	})

	it('supports the error cause', () => {
		const cause = new TypeError('fetch failed')

		const error = new EchoError('Test error', config, request, undefined, {
			cause
		})

		expect(error.cause).toBe(cause)
	})

	it('is an Error named "EchoError"', () => {
		const error = createError()

		expect(error).toBeInstanceOf(Error)
		expect(error).toBeInstanceOf(EchoError)
		expect(error.name).toBe('EchoError')
		expect(String(error)).toBe('EchoError: Test error')
	})

	it('has a stack trace', () => {
		expect(createError().stack).toEqual(expect.stringContaining('Test error'))
	})

	it('serializes the error to JSON', () => {
		const error = createError()

		expect(error.toJSON()).toStrictEqual({
			name: 'EchoError',
			message: 'Test error',
			code: undefined,
			status: 200,
			method: 'GET',
			url: 'https://api.example.com/api'
		})
	})

	it('serializes an error without a response', () => {
		const error = new EchoError('Test error', config, request)

		expect(error.toJSON()).toStrictEqual({
			name: 'EchoError',
			message: 'Test error',
			code: undefined,
			status: undefined,
			method: 'GET',
			url: 'https://api.example.com/api'
		})
	})

	it('serializes the error code', () => {
		const error = new EchoError('Test error', config, request, response, {
			code: EchoErrorCode.NETWORK
		})

		expect(error.toJSON()).toStrictEqual({
			name: 'EchoError',
			message: 'Test error',
			code: EchoErrorCode.NETWORK,
			status: 200,
			method: 'GET',
			url: 'https://api.example.com/api'
		})
	})
})

describe('isEchoError', () => {
	class CustomError extends EchoError {}

	it.each([
		{ name: 'an EchoError', error: createError() },
		{
			name: 'a subclass of EchoError',
			error: new CustomError('Test error', config, request)
		},
		{
			name: 'an object named "EchoError"',
			error: { name: 'EchoError', message: 'Test error' }
		}
	])('returns true for $name', ({ error }) => {
		expect(isEchoError(error)).toBe(true)
	})

	it.each([
		{ name: 'null', error: null },
		{ name: 'undefined', error: undefined },
		{ name: 'a number', error: 123 },
		{ name: 'a boolean', error: true },
		{ name: 'a string', error: 'EchoError' },
		{ name: 'an Error', error: new Error('Test error') },
		{ name: 'an object without a name', error: { message: 'Test error' } },
		{
			name: 'an object with a different name',
			error: { name: 'SomeOtherError', message: 'Test error' }
		}
	])('returns false for $name', ({ error }) => {
		expect(isEchoError(error)).toBe(false)
	})

	it('narrows the type to EchoError', () => {
		const error: unknown = createError()

		if (isEchoError(error)) {
			expectTypeOf(error).toEqualTypeOf<EchoError>()
		}
	})
})

describe('getErrorCode', () => {
	it.each([
		{ name: 'undefined', signal: undefined },
		{ name: 'null', signal: null },
		{ name: 'a non-aborted signal', signal: new AbortController().signal }
	])('returns NETWORK for $name', ({ signal }) => {
		expect(getErrorCode(signal)).toBe(EchoErrorCode.NETWORK)
	})

	it('returns TIMEOUT for an aborted signal with TimeoutError reason', () => {
		const signal = AbortSignal.abort(
			new DOMException('The operation timed out', 'TimeoutError')
		)

		expect(getErrorCode(signal)).toBe(EchoErrorCode.TIMEOUT)
	})

	it.each([
		{
			name: 'an Error',
			reason: new Error('Aborted')
		},
		{
			name: 'an AbortError',
			reason: new DOMException('Aborted', 'AbortError')
		},
		{
			name: 'a string',
			reason: 'Aborted'
		},
		{
			name: 'undefined',
			reason: undefined
		}
	])(
		'returns CANCELED for an aborted signal with $name reason',
		({ reason }) => {
			const signal = AbortSignal.abort(reason)

			expect(getErrorCode(signal)).toBe(EchoErrorCode.CANCELED)
		}
	)
})
