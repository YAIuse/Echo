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
				...DEFAULT_HEADERS,
				'X-Custom': 'value'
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
				'X-Trace': 'first>second'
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
			expect(response.config.headers).toEqual(DEFAULT_HEADERS)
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

		it('sends a network error to request handlers only', async () => {
			const requestHandler = vi.fn(() => ({ data: 'handled', status: 200 }))
			const responseHandler = vi.fn()
			echo.interceptors.request.use('req', null, requestHandler)
			echo.interceptors.response.use('res', null, responseHandler)

			mockFetchRejectOnce()

			const response = await echo.get('/resource')

			expect(requestHandler).toHaveBeenCalledTimes(1)
			expect(responseHandler).not.toHaveBeenCalled()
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

		it('sends the value returned by a request handler instead of the request', async () => {
			const onReject = vi.fn(_ => ({
				method: 'GET',
				url: 'https://fallback.example.com/resource'
			}))
			echo.interceptors.request.use(
				'failing',
				() => {
					throw new Error('Request interceptor failed')
				},
				onReject
			)

			mockFetchJsonSuccessOnce()

			await echo.get('/resource')

			expect(onReject).toHaveBeenCalledTimes(1)
			expect(onReject.mock.calls[0]?.[0].message).toBe(
				'Request interceptor failed'
			)
			expect(fetchCall().url).toBe('https://fallback.example.com/resource')
		})

		it('sends an error thrown by a response interceptor to response handlers', async () => {
			const onRequest = vi.fn()
			const onReject = vi.fn(_ => ({
				data: 'handled',
				status: 200
			}))
			echo.interceptors.request.use('req', null, onRequest)
			echo.interceptors.response.use(
				'failing',
				() => {
					throw new Error('Response interceptor failed')
				},
				onReject
			)

			const response = await send()

			expect(onRequest).not.toHaveBeenCalled()
			expect(onReject).toHaveBeenCalledTimes(1)
			expect(onReject.mock.calls[0]?.[0].message).toBe(
				'Response interceptor failed'
			)
			expect(response.data).toBe('handled')
		})

		it('rethrows a non-Error when the handler returns it unchanged', async () => {
			echo.interceptors.response.use(
				'throw-string',
				() => {
					throw 'string error'
				},
				error => error
			)

			await expect(send()).rejects.toBe('string error')
		})

		it('rethrows a non-Error thrown by an interceptor as is', async () => {
			echo.interceptors.response.use('throw-string', () => {
				throw 'string error'
			})

			await expect(send()).rejects.toBe('string error')
		})
	})

	describe.each([
		{
			kind: 'request',
			trigger: 'a network error',
			arrange: () => {
				mockFetchRejectOnce()
			},
			message: 'Network Error'
		},
		{
			kind: 'response',
			trigger: 'an unsuccessful response',
			arrange: () => {
				mockFetchJsonFailedOnce()
			},
			message: 'Not Found'
		}
	] as const)(
		'rejection handlers of $kind interceptors ($trigger)',
		({ kind, arrange, message }) => {
			const onRejected = (key: string, handler: (error: unknown) => unknown) =>
				echo.interceptors[kind].use(key, null, handler)

			it('receives an EchoError', async () => {
				const handler = vi.fn(error => error)
				onRejected('handler', handler)
				arrange()

				await expect(echo.get('/resource')).rejects.toBeInstanceOf(EchoError)

				expect(handler).toHaveBeenCalledTimes(1)
				const error = handler.mock.calls[0]?.[0]
				expect(isEchoError(error)).toBe(true)
				expect(error.message).toBe(message)
			})

			it('resolves with the value returned by the handler', async () => {
				onRejected('handler', () => ({ data: 'recovered', status: 200 }))
				arrange()

				await expect(echo.get('/resource')).resolves.toEqual({
					data: 'recovered',
					status: 200
				})
			})

			it('rethrows the error when the handler returns it unchanged', async () => {
				const handler = vi.fn(error => error)
				onRejected('handler', handler)
				arrange()

				await expect(echo.get('/resource')).rejects.toMatchObject({
					name: 'EchoError',
					message
				})
			})

			it('passes the error through the handlers until one of them recovers', async () => {
				const passThrough = vi.fn(error => error)
				const recover = vi.fn((_error: unknown) => ({
					data: 'recovered',
					status: 200
				}))
				onRejected('pass-through', passThrough)
				onRejected('recover', recover)
				arrange()

				const response = await echo.get('/resource')

				expect(passThrough).toHaveBeenCalledTimes(1)
				expect(recover).toHaveBeenCalledTimes(1)
				expect(recover.mock.calls[0]?.[0]).toBe(passThrough.mock.calls[0]?.[0])
				expect(response.data).toBe('recovered')
			})

			it('throws an Error returned by the handler instead of the original one', async () => {
				const replacement = new SyntaxError('Replaced')
				onRejected('handler', () => replacement)
				arrange()

				await expect(echo.get('/resource')).rejects.toBe(replacement)
			})

			it('propagates an error thrown by the handler', async () => {
				const failure = new Error('Handler failed')
				onRejected('handler', () => {
					throw failure
				})
				arrange()

				await expect(echo.get('/resource')).rejects.toBe(failure)
			})

			it('resolves undefined when the handler returns undefined', async () => {
				onRejected('handler', () => undefined)
				arrange()

				await expect(echo.get('/resource')).resolves.toBeUndefined()
			})
		}
	)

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

				if (config._isRetry) return error
				config._isRetry = true

				try {
					token = await refresh()
				} catch {
					return error
				}

				return await echo.request(config)
			})
		})

		const sentAuthorizations = () =>
			fetchMock.mock.calls.map(
				([, init]) => (init?.headers as Record<string, string>).Authorization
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

		it('applies response interceptors to the retried response only once', async () => {
			mockFetchJsonOnce({ message: 'Jwt expired' }, { status: 401 })
			mockFetchJsonOnce({ payload: { user: 'admin' } })

			const onResponse = vi.fn(response => ({
				...response,
				data: response.data.payload
			}))

			echo.interceptors.response.use('unwrap', onResponse)

			const response = await echo.get('/protected')

			expect(onResponse).toHaveBeenCalledTimes(1)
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
