import { EchoError, isEchoError } from './error.ts'
import { EchoFetch } from './fetch.ts'
import type {
	EchoConfig,
	EchoCreateConfig,
	EchoRequestOptions,
	EchoResponse
} from './types.ts'
import { buildRequest } from './utils/buildRequest.ts'
import { deepMerge } from './utils/deepMerge.ts'
import { getErrorMessage } from './utils/getErrorMessage.ts'

export class EchoMethods {
	constructor(
		readonly request: <T>(config: EchoConfig) => Promise<EchoResponse<T>>
	) {}

	get = <T>(url: string, options: EchoRequestOptions = {}) => {
		return this.request<T>({ method: 'GET', url, ...options })
	}
	post = <T>(url: string, body?: any, options: EchoRequestOptions = {}) => {
		return this.request<T>({ method: 'POST', url, body, ...options })
	}
	put = <T>(url: string, body?: any, options: EchoRequestOptions = {}) => {
		return this.request<T>({ method: 'PUT', url, body, ...options })
	}
	patch = <T>(url: string, body?: any, options: EchoRequestOptions = {}) => {
		return this.request<T>({ method: 'PATCH', url, body, ...options })
	}
	delete = <T>(url: string, options: EchoRequestOptions = {}) => {
		return this.request<T>({ method: 'DELETE', url, ...options })
	}
}

export type EchoClientInstance = Omit<EchoClient, 'createConfig'>

export class EchoClient extends EchoFetch implements EchoMethods {
	constructor(protected readonly createConfig: EchoCreateConfig = {}) {
		super()
	}

	request = async <T>(configure: EchoConfig): Promise<EchoResponse<T>> => {
		const config = deepMerge(this.createConfig, configure)
		const request = buildRequest(config)

		return await this.send<T>(config, request).catch(error => {
			if (isEchoError(error)) throw error
			throw new EchoError(getErrorMessage(error), config, request, undefined, {
				cause: error
			})
		})
	}

	private methods = new EchoMethods(this.request)

	get = this.methods.get
	post = this.methods.post
	put = this.methods.put
	patch = this.methods.patch
	delete = this.methods.delete
}
