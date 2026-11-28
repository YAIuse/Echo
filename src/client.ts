import { EchoFetch } from './fetch.ts'
import type {
	EchoConfig,
	EchoCreateConfig,
	EchoRequestOptions,
	EchoResponse
} from './types.ts'
import { buildRequest } from './utils/buildRequest.ts'
import { mergeConfig } from './utils/mergeConfig.ts'

export class EchoMethods {
	constructor(
		readonly request: <T>(config: EchoConfig) => Promise<EchoResponse<T>>
	) {}

	get = <T>(url: string, options: EchoRequestOptions = {}) => {
		return this.request<T>({ ...options, method: 'GET', url })
	}
	head = <T>(url: string, options: EchoRequestOptions = {}) => {
		return this.request<T>({ ...options, method: 'HEAD', url })
	}
	options = <T>(url: string, options: EchoRequestOptions = {}) => {
		return this.request<T>({ ...options, method: 'OPTIONS', url })
	}
	delete = <T>(url: string, options: EchoRequestOptions = {}) => {
		return this.request<T>({ ...options, method: 'DELETE', url })
	}
	post = <T>(url: string, body?: unknown, options: EchoRequestOptions = {}) => {
		return this.request<T>({ ...options, method: 'POST', url, body })
	}
	put = <T>(url: string, body?: unknown, options: EchoRequestOptions = {}) => {
		return this.request<T>({ ...options, method: 'PUT', url, body })
	}
	patch = <T>(
		url: string,
		body?: unknown,
		options: EchoRequestOptions = {}
	) => {
		return this.request<T>({ ...options, method: 'PATCH', url, body })
	}
}

export type EchoClientInstance = EchoMethods

export class EchoClient extends EchoFetch implements EchoMethods {
	constructor(protected readonly createConfig: EchoCreateConfig = {}) {
		super()
	}

	request = async <T>(configure: EchoConfig): Promise<EchoResponse<T>> => {
		const config = mergeConfig(this.createConfig, configure)
		return await this.send<T>(config, buildRequest(config))
	}

	private methods = new EchoMethods(this.request)

	get = this.methods.get
	head = this.methods.head
	options = this.methods.options
	delete = this.methods.delete
	post = this.methods.post
	put = this.methods.put
	patch = this.methods.patch
}
