import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { EchoConfig, EchoInstance } from '../src/index.ts'
import defaultEcho, { Echo, EchoError, isEchoError } from '../src/index.ts'

import { deepFreeze } from './helpers.ts'
import {
	fetchCall,
	fetchMock,
	mockFetchJsonFailedOnce,
	mockFetchJsonOnce,
	mockFetchJsonSuccessOnce,
	mockFetchRejectOnce
} from './mock.ts'

const BASE_URL = 'https://api.example.com/api'
const DEFAULT_HEADERS = { 'Content-Type': 'application/json' }
const EXPECTED_HEADERS = { 'content-type': 'application/json' }

const interceptorKinds = ['request', 'response'] as const
type InterceptorKind = (typeof interceptorKinds)[number]

const track = (
	echo: EchoInstance,
	kind: InterceptorKind,
	key: string,
	onCall: () => void | Promise<void>
) => {
	if (kind === 'request') {
		echo.interceptors.request.use(key, config => {
			const result = onCall()
			return result ? result.then(() => config) : config
		})
	} else {
		echo.interceptors.response.use(key, response => {
			const result = onCall()
			return result ? result.then(() => response) : response
		})
	}
}

describe('Echo', () => {
	let echo: EchoInstance

	beforeEach(() => {
		echo = new Echo().create(
			deepFreeze({ baseURL: BASE_URL, headers: DEFAULT_HEADERS })
		)
	})

	const send = async () => {
		mockFetchJsonSuccessOnce()
		return await echo.get('/resource')
	}

	describe('create', () => {
		it('the default export is ready to send requests', async () => {
			mockFetchJsonSuccessOnce()

			const response = await defaultEcho.get('https://api.example.com/ping')

			expect(response.data).toEqual({ ok: true })
		})

		it('creates instances with independent default configs', async () => {
			const echoFactory = new Echo()
			const first = echoFactory.create({ baseURL: 'https://first.example.com' })
			const second = echoFactory.create({
				baseURL: 'https://second.example.com'
			})

			mockFetchJsonSuccessOnce()
			mockFetchJsonSuccessOnce()

			await first.get('/resource')
			await second.get('/resource')

			expect(fetchCall(0).url).toBe('https://first.example.com/resource')
			expect(fetchCall(1).url).toBe('https://second.example.com/resource')
		})

		it('creates instances with independent interceptors', async () => {
			const echoFactory = new Echo()
			const first = echoFactory.create()
			const second = echoFactory.create()

			const interceptor = vi.fn((config: EchoConfig) => config)
			first.interceptors.request.use('isolated', interceptor)

			mockFetchJsonSuccessOnce()
			mockFetchJsonSuccessOnce()

			await first.get('/first')
			await second.get('/second')

			expect(interceptor).toHaveBeenCalledTimes(1)
		})
	})

	describe.each(interceptorKinds)('%s interceptors management', kind => {
		const other = kind === 'request' ? 'response' : 'request'
		let calls: string[]

		beforeEach(() => {
			calls = []
		})

		const use = (key: string, label = key) =>
			track(echo, kind, key, () => {
				calls.push(label)
			})

		it('runs interceptors in the order of registration and waits for async ones', async () => {
			track(echo, kind, 'slow', async () => {
				await new Promise(resolve => setTimeout(resolve, 5))
				calls.push('slow')
			})
			use('fast')

			await send()

			expect(calls).toEqual(['slow', 'fast'])
		})

		it('keeps interceptors between requests', async () => {
			use('persistent')

			await send()
			await send()

			expect(calls).toEqual(['persistent', 'persistent'])
		})

		it('does not run an ejected interceptor', async () => {
			use('removed')
			use('kept')

			echo.interceptors[kind].eject('removed')
			await send()

			expect(calls).toEqual(['kept'])
		})

		it('ignores ejecting an unknown key', async () => {
			use('kept')

			expect(() => echo.interceptors[kind].eject('unknown')).not.toThrow()
			await send()

			expect(calls).toEqual(['kept'])
		})

		it('clears all interceptors of its own kind only', async () => {
			use('first')
			use('second')
			track(echo, other, 'other-kind', () => {
				calls.push('other-kind')
			})

			echo.interceptors[kind].clear()
			await send()

			expect(calls).toEqual(['other-kind'])
		})

		it('replaces an interceptor that is registered again with the same key', async () => {
			use('same-key', 'old')
			use('same-key', 'new')

			await send()

			expect(calls).toEqual(['new'])
		})
	})

	describe('request interceptors', () => {
		it('can modify the request that is sent', async () => {
			echo.interceptors.request.use('header', config => ({
				...config,
				headers: { ...config.headers, 'X-Custom': 'value' }
			}))

			await send()

			expect(fetchCall().init.headers).toEqual({
				...EXPECTED_HEADERS,
				'x-custom': 'value'
			})
		})

		it('passes the result of each interceptor to the next one', async () => {
			echo.interceptors.request.use('first', config => ({
				...config,
				headers: { ...config.headers, 'X-Trace': 'first' }
			}))
			echo.interceptors.request.use('second', async config => ({
				...config,
				headers: {
					...config.headers,
					'X-Trace': `${config.headers?.['X-Trace']}>second`
				}
			}))

			await send()

			expect(fetchCall().init.headers).toMatchObject({
				...EXPECTED_HEADERS,
				'x-trace': 'first>second'
			})
		})

		it('receives the built request', async () => {
			const receivedRequest = vi.fn((config: EchoConfig) => config)
			echo = new Echo().create(deepFreeze({ baseURL: BASE_URL }))
			echo.interceptors.request.use('spy', receivedRequest)

			mockFetchJsonSuccessOnce()

			await echo.post('/resource', { a: 1 }, { params: { page: 1 } })

			expect(receivedRequest.mock.calls[0]?.[0]).toStrictEqual({
				method: 'POST',
				url: `${BASE_URL}/resource?page=1`,
				headers: {
					'content-type': 'application/json'
				},
				body: '{"a":1}'
			})
		})

		it('does not leak its changes into response.config', async () => {
			echo.interceptors.request.use('auth', config => ({
				...config,
				headers: { ...config.headers, Authorization: 'Bearer token' }
			}))

			const response = await send()

			expect(response.request.headers).toHaveProperty(
				'Authorization',
				'Bearer token'
			)
			expect(response.config.headers).toEqual(EXPECTED_HEADERS)
		})
	})

	describe('response interceptors', () => {
		it('can modify the response', async () => {
			echo.interceptors.response.use('modifier', response => ({
				...response,
				data: { ...response.data, modified: true }
			}))

			const response = await send()

			expect(response.data).toEqual({ ok: true, modified: true })
		})

		it('passes the result of each interceptor to the next one', async () => {
			echo.interceptors.response.use('first', response => ({
				...response,
				data: { ...response.data, trace: 'first' }
			}))
			echo.interceptors.response.use('second', async response => ({
				...response,
				data: { ...response.data, trace: `${response.data.trace}>second` }
			}))

			const response = await send()

			expect(response.data).toEqual({ ok: true, trace: 'first>second' })
		})

		it('resolves with whatever the interceptor returns', async () => {
			echo.interceptors.response.use(
				'custom',
				() => ({ custom: 'data' }) as never
			)

			await expect(send()).resolves.toEqual({ custom: 'data' })
		})
	})

	describe('error routing', () => {
		it('sends an unsuccessful response to response handlers only', async () => {
			const requestHandler = vi.fn()
			const responseHandler = vi.fn(() => ({ data: 'handled', status: 200 }))
			echo.interceptors.request.use('req', null, requestHandler)
			echo.interceptors.response.use('res', null, responseHandler)

			mockFetchJsonFailedOnce()

			const response = await echo.get('/resource')

			expect(requestHandler).not.toHaveBeenCalled()
			expect(responseHandler).toHaveBeenCalledTimes(1)
			expect(response.data).toBe('handled')
		})

		it('sends a network error to response handlers only', async () => {
			const requestHandler = vi.fn()
			const responseHandler = vi.fn(() => ({
				data: 'handled',
				status: 200
			}))
			echo.interceptors.request.use('req', null, requestHandler)
			echo.interceptors.response.use('res', null, responseHandler)

			mockFetchRejectOnce()

			const response = await echo.get('/resource')

			expect(requestHandler).not.toHaveBeenCalled()
			expect(responseHandler).toHaveBeenCalledTimes(1)
			expect(response.data).toBe('handled')
		})

		it('does not send the request when a request interceptor throws', async () => {
			const failure = new Error('Request interceptor failed')
			echo.interceptors.request.use('failing', () => {
				throw failure
			})

			await expect(echo.get('/resource')).rejects.toBe(failure)
			expect(fetchMock).not.toHaveBeenCalled()
		})

		it('uses the request returned by the next request rejection handler', async () => {
			const failure = new Error('Request interceptor failed')
			const onReject = vi.fn(() => ({
				method: 'GET',
				url: 'https://fallback.example.com/resource'
			}))

			echo.interceptors.request.use('failing', () => {
				throw failure
			})
			echo.interceptors.request.use('fallback', undefined, onReject)

			mockFetchJsonSuccessOnce()

			await echo.get('/resource')

			expect(onReject).toHaveBeenCalledTimes(1)
			expect(onReject).toHaveBeenCalledWith(failure)
			expect(fetchCall().url).toBe('https://fallback.example.com/resource')
		})

		it('sends an error thrown by a response interceptor to the next rejection handler', async () => {
			const failure = new Error('Response interceptor failed')
			const onReject = vi.fn(() => ({
				data: 'handled',
				status: 200
			}))

			echo.interceptors.response.use('failing', () => {
				throw failure
			})
			echo.interceptors.response.use('fallback', undefined, onReject)

			const response = await send()

			expect(onReject).toHaveBeenCalledTimes(1)
			expect(onReject).toHaveBeenCalledWith(failure)
			expect(response.data).toBe('handled')
		})

		it('resolves with a non-Error returned by a rejection handler', async () => {
			echo.interceptors.response.use('throw-string', () => {
				throw 'string error'
			})
			echo.interceptors.response.use(
				'recover-string',
				undefined,
				error => error
			)

			await expect(send()).resolves.toBe('string error')
		})

		it('propagates a non-Error thrown by an interceptor', async () => {
			echo.interceptors.response.use('throw-string', () => {
				throw 'string error'
			})

			await expect(send()).rejects.toBe('string error')
		})
	})

	describe('rejection handlers of response interceptors (an unsuccessful response)', () => {
		const arrange = () => mockFetchJsonFailedOnce()

		const onRejected = (key: string, handler: (error: unknown) => unknown) =>
			echo.interceptors.response.use(key, undefined, handler)

		it('receives an EchoError', async () => {
			const handler = vi.fn((error: unknown) => {
				throw error
			})

			arrange()
			onRejected('handler', handler)

			await expect(echo.get('/resource')).rejects.toBeInstanceOf(EchoError)

			expect(handler).toHaveBeenCalledTimes(1)

			const error = handler.mock.calls[0]?.[0]

			expect(isEchoError(error)).toBe(true)
			expect(error).toMatchObject({ message: 'Not Found' })
		})

		it('resolves with the value returned by the handler', async () => {
			arrange()
			onRejected('handler', () => ({
				data: 'recovered',
				status: 200
			}))

			await expect(echo.get('/resource')).resolves.toEqual({
				data: 'recovered',
				status: 200
			})
		})

		it('resolves with the error when the handler returns it unchanged', async () => {
			const handler = vi.fn((error: unknown) => error)

			arrange()
			onRejected('handler', handler)

			const result = await echo.get('/resource')

			expect(handler).toHaveBeenCalledTimes(1)
			expect(result).toBe(handler.mock.results[0]?.value)
			expect(result).toBeInstanceOf(EchoError)
		})

		it('passes the error through rejection handlers until one recovers', async () => {
			const passThrough = vi.fn((error: unknown) => {
				throw error
			})
			const recover = vi.fn((_error: unknown) => ({
				data: 'recovered',
				status: 200
			}))

			arrange()
			onRejected('pass-through', passThrough)
			onRejected('recover', recover)

			const response = await echo.get('/resource')

			expect(passThrough).toHaveBeenCalledTimes(1)
			expect(recover).toHaveBeenCalledTimes(1)
			expect(recover.mock.calls[0]?.[0]).toBe(passThrough.mock.calls[0]?.[0])
			expect(response.data).toBe('recovered')
		})

		it('resolves with the Error returned by the handler', async () => {
			const replacement = new SyntaxError('Replaced')

			arrange()
			onRejected('handler', () => replacement)

			await expect(echo.get('/resource')).resolves.toBe(replacement)
		})

		it('propagates an error thrown by the handler', async () => {
			const failure = new Error('Handler failed')

			arrange()
			onRejected('handler', () => {
				throw failure
			})

			await expect(echo.get('/resource')).rejects.toBe(failure)
		})

		it('resolves undefined when the handler returns undefined', async () => {
			arrange()
			onRejected('handler', () => undefined)

			await expect(echo.get('/resource')).resolves.toBeUndefined()
		})
	})

	describe('retrying a request after refreshing the token', () => {
		type RetryConfig = EchoConfig & { _isRetry?: boolean }

		let refreshCalls: number
		let refresh: () => Promise<string>

		beforeEach(() => {
			refreshCalls = 0
			refresh = async () => {
				refreshCalls++
				return 'new-token'
			}

			let token = 'expired-token'

			echo.interceptors.request.use('auth', config => ({
				...config,
				headers: { ...config.headers, Authorization: `Bearer ${token}` }
			}))
			echo.interceptors.response.use('auth', null, async error => {
				if (!isEchoError(error) || error.response?.status !== 401) return error

				const config = error.config as RetryConfig

				if (config._isRetry) throw error
				config._isRetry = true

				try {
					token = await refresh()
				} catch {
					throw error
				}

				return await echo.request(config)
			})
		})

		const sentAuthorizations = () =>
			fetchMock.mock.calls.map(
				([, init]) => (init?.headers as Record<string, string>).authorization
			)

		it('retries once with the new token and resolves with the retried response', async () => {
			mockFetchJsonOnce({ message: 'Jwt expired' }, { status: 401 })
			mockFetchJsonOnce({ user: 'admin' })

			const response = await echo.get('/protected')

			expect(response.status).toBe(200)
			expect(response.data).toEqual({ user: 'admin' })
			expect(refreshCalls).toBe(1)
			expect(sentAuthorizations()).toEqual([
				'Bearer expired-token',
				'Bearer new-token'
			])
		})

		it('applies response interceptors to both the original and retried responses', async () => {
			mockFetchJsonOnce({ message: 'Jwt expired' }, { status: 401 })
			mockFetchJsonOnce({ payload: { user: 'admin' } })

			const onResponse = vi.fn(response => ({
				...response,
				data: response.data.payload ?? response.data
			}))

			echo.interceptors.response.use('unwrap', onResponse)

			const response = await echo.get('/protected')

			expect(onResponse).toHaveBeenCalledTimes(2)
			expect(response.data).toEqual({ user: 'admin' })
		})

		it('does not retry again when the retried request fails with 401 too', async () => {
			mockFetchJsonOnce({ message: 'Jwt expired' }, { status: 401 })
			mockFetchJsonOnce({ message: 'Jwt expired' }, { status: 401 })

			await expect(echo.get('/protected')).rejects.toMatchObject({
				message: 'Jwt expired',
				response: { status: 401 },
				config: { _isRetry: true }
			})

			expect(fetchMock).toHaveBeenCalledTimes(2)
			expect(refreshCalls).toBe(1)
			expect(sentAuthorizations()).toEqual([
				'Bearer expired-token',
				'Bearer new-token'
			])
		})

		it('rejects with the original error when the refresh fails', async () => {
			refresh = async () => {
				refreshCalls++
				throw new Error('Refresh failed')
			}
			mockFetchJsonOnce({ message: 'Jwt expired' }, { status: 401 })

			await expect(echo.get('/protected')).rejects.toMatchObject({
				message: 'Jwt expired'
			})

			expect(fetchMock).toHaveBeenCalledTimes(1)
			expect(refreshCalls).toBe(1)
		})
	})
})
