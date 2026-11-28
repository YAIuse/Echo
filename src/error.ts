import {
	type EchoConfig,
	EchoErrorCode,
	type EchoErrorOptions,
	type EchoRequest,
	type EchoResponse
} from './types.ts'

export const getErrorCode = (signal?: AbortSignal | null): EchoErrorCode => {
	if (!signal?.aborted) return EchoErrorCode.NETWORK
	const { reason } = signal

	return reason instanceof DOMException && reason.name === 'TimeoutError'
		? EchoErrorCode.TIMEOUT
		: EchoErrorCode.CANCELED
}

export function isEchoError(error: unknown): error is EchoError {
	return (
		error instanceof EchoError ||
		(typeof error === 'object' &&
			error !== null &&
			'name' in error &&
			error.name === 'EchoError')
	)
}

export class EchoError extends Error {
	override name = 'EchoError'
	readonly code?: EchoErrorCode

	declare readonly config: EchoConfig
	declare readonly request: EchoRequest
	declare readonly response?: EchoResponse

	constructor(
		message: string,
		config: EchoConfig,
		request: EchoRequest,
		response?: EchoResponse,
		options?: EchoErrorOptions
	) {
		super(message, options)
		this.code = options?.code

		Object.defineProperties(this, {
			config: { value: config },
			request: { value: request },
			response: { value: response }
		})
	}

	toJSON() {
		return {
			name: this.name,
			message: this.message,
			code: this.code,
			status: this.response?.status,
			method: this.request.method,
			url: this.request.url
		}
	}
}
