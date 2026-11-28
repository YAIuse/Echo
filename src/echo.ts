import { EchoClient, EchoMethods } from './client.ts'
import type {
	EchoConfig,
	EchoCreateConfig,
	EchoInterceptor,
	EchoRequestInterceptors,
	EchoResponse,
	EchoResponseInterceptors
} from './types.ts'
import { buildRequest } from './utils/buildRequest.ts'
import { mergeConfig } from './utils/mergeConfig.ts'

export const runInterceptors = <T>(
	promise: Promise<T>,
	interceptors: EchoInterceptor<T>[]
): Promise<T> => {
	for (const { onFulfilled, onRejected } of interceptors) {
		promise = promise.then(
			onFulfilled ?? undefined,
			onRejected ?? undefined
		) as Promise<T>
	}
	return promise
}

const createInterceptorManager = <T>(
	store: Map<string, EchoInterceptor<T>>
) => ({
	use: (
		key: string,
		onFulfilled?: EchoInterceptor<T>['onFulfilled'],
		onRejected?: EchoInterceptor<T>['onRejected']
	) => {
		store.set(key, { onFulfilled, onRejected })
	},
	eject: (key: string) => {
		store.delete(key)
	},
	clear: () => {
		store.clear()
	}
})

export type EchoInstance = ReturnType<Echo['create']>

export class Echo extends EchoClient {
	create = (createConfig: EchoCreateConfig = {}) => {
		const commonConfig = mergeConfig(this.createConfig, createConfig)

		const requestInterceptors: EchoRequestInterceptors = new Map()
		const responseInterceptors: EchoResponseInterceptors = new Map()

		const request = async <T>(
			configure: EchoConfig
		): Promise<EchoResponse<T>> => {
			const config = mergeConfig(commonConfig, configure)

			const requestChain = [...requestInterceptors.values()]
			const responseChain = [...responseInterceptors.values()]

			const finalRequest = await runInterceptors(
				Promise.resolve(buildRequest(config)),
				requestChain
			)

			return await runInterceptors(
				this.send<T>(config, finalRequest),
				responseChain
			)
		}

		return {
			...new EchoMethods(request),
			interceptors: {
				request: createInterceptorManager(requestInterceptors),
				response: createInterceptorManager(responseInterceptors)
			}
		}
	}
}
