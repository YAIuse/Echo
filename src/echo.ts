import { EchoClient, EchoMethods } from './client.ts'
import { EchoError, isEchoError } from './error.ts'
import type {
	EchoConfig,
	EchoCreateConfig,
	EchoInterceptorsType,
	EchoRequest,
	EchoRequestInterceptors,
	EchoResponse,
	EchoResponseInterceptors
} from './types.ts'
import { buildRequest } from './utils/buildRequest.ts'
import { deepMerge } from './utils/deepMerge.ts'
import { getErrorMessage } from './utils/getErrorMessage.ts'

export type EchoInstance = ReturnType<Echo['create']>

export class Echo extends EchoClient {
	create = (createConfig: EchoCreateConfig = {}) => {
		const requestInterceptors: EchoRequestInterceptors = new Map()
		const responseInterceptors: EchoResponseInterceptors = new Map()

		const getInterceptor = (type: EchoInterceptorsType) =>
			type === 'request' ? requestInterceptors : responseInterceptors

		const runFulfilled = async <T>(type: EchoInterceptorsType, input: T) => {
			const interceptors = getInterceptor(type)

			for (const { onFulfilled } of interceptors.values()) {
				if (!onFulfilled) continue
				input = (await onFulfilled(input as any)) as T
			}
			return input
		}

		const runRejected = async (type: EchoInterceptorsType, error: unknown) => {
			const interceptors = getInterceptor(type)

			for (const { onRejected } of interceptors.values()) {
				if (!onRejected) continue

				const result = await onRejected(error)
				if (result === error) continue
				if (!(result instanceof Error)) return result
				error = result
			}

			throw error
		}

		const request = async <T>(
			configure: EchoConfig
		): Promise<EchoResponse<T>> => {
			const config = deepMerge(createConfig, configure)

			const finalRequest = await runFulfilled(
				'request',
				buildRequest(config)
			).catch(error => runRejected('request', error))

			let response: EchoResponse<T>
			try {
				response = await this.send<T>(config, finalRequest)
			} catch (error) {
				return isEchoError(error)
					? await runRejected('response', error)
					: await runRejected(
							'request',
							new EchoError(
								getErrorMessage(error),
								config,
								finalRequest,
								undefined,
								{ cause: error }
							)
						)
			}

			return await runFulfilled('response', response).catch(error =>
				runRejected('response', error)
			)
		}

		return {
			...new EchoMethods(request),
			interceptors: {
				request: {
					use: (
						key: string,
						onFulfilled?:
							| ((value: EchoRequest) => EchoRequest | Promise<EchoRequest>)
							| null,
						onRejected?: null | ((error: unknown) => any)
					) => {
						requestInterceptors.set(key, {
							onFulfilled,
							onRejected
						})
					},
					eject: (key: string) => requestInterceptors.delete(key),
					clear: () => requestInterceptors.clear()
				},
				response: {
					use: (
						key: string,
						onFulfilled?:
							| null
							| ((value: EchoResponse) => EchoResponse | Promise<EchoResponse>),
						onRejected?: null | ((error: unknown) => any)
					) => {
						responseInterceptors.set(key, {
							onFulfilled,
							onRejected
						})
					},
					eject: (key: string) => responseInterceptors.delete(key),
					clear: () => responseInterceptors.clear()
				}
			}
		}
	}
}
