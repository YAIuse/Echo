import type { EchoConfig, EchoRequest, EchoResponse } from './types.ts'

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

	constructor(
		readonly message: string,
		readonly config: EchoConfig,
		readonly request: EchoRequest,
		readonly response?: EchoResponse,
		options?: ErrorOptions
	) {
		super(message, options)
	}
}
