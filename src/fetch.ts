import { EchoError, getErrorCode } from './error.ts'
import {
	type EchoConfig,
	EchoErrorCode,
	type EchoRequest,
	type EchoResponse
} from './types.ts'
import { getErrorMessage } from './utils/getErrorMessage.ts'
import { normalizeHeaders } from './utils/helpers.ts'
import { assertResponseType, parseResponse } from './utils/parseResponse.ts'

const isSuccessStatus = (status: number) => status >= 200 && status < 300

const isReadableStream = (value: unknown): value is ReadableStream =>
	typeof ReadableStream !== 'undefined' && value instanceof ReadableStream

const buildSignal = (
	signal: AbortSignal | null | undefined,
	timeout?: number
) => {
	if (!timeout) return signal

	const timeoutSignal = AbortSignal.timeout(timeout)

	return signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal
}

const getStatusMessage = ({ data, status, statusText }: EchoResponse) =>
	getErrorMessage(
		data,
		statusText || `Request failed with status code ${status}`
	)

const toResponse = (
	response: Response,
	data: unknown,
	config: EchoConfig,
	request: EchoRequest
): EchoResponse<unknown> => ({
	data,
	status: response.status,
	statusText: response.statusText,
	headers: Object.fromEntries(response.headers),
	config,
	request
})

type FetchInit = RequestInit & {
	duplex?: 'half'
}

export class EchoFetch {
	protected send = async <T>(
		config: EchoConfig,
		request: EchoRequest
	): Promise<EchoResponse<T>> => {
		const {
			url,
			timeout,
			responseType,
			validateStatus = isSuccessStatus,
			...init
		} = request

		assertResponseType(responseType)

		const signal = buildSignal(init.signal, timeout)

		const fail = (
			cause: unknown,
			code: EchoErrorCode,
			response?: EchoResponse,
			message = getErrorMessage(cause)
		) =>
			new EchoError(message, config, request, response, {
				code,
				...(cause !== undefined && { cause })
			})

		let fetchResponse: Response

		try {
			const fetchInit: FetchInit = {
				...init,
				headers: normalizeHeaders(init.headers),
				signal,
				...(isReadableStream(init.body) && { duplex: 'half' })
			}

			fetchResponse = await fetch(url, fetchInit)
		} catch (error) {
			throw fail(error, getErrorCode(signal))
		}

		let data: unknown
		let parseError: unknown
		let hasParseError = false

		try {
			data = await parseResponse(fetchResponse, responseType)
		} catch (error) {
			hasParseError = true
			parseError = error
		}

		const response = toResponse(fetchResponse, data, config, request)

		if (signal?.aborted) {
			throw fail(signal.reason, getErrorCode(signal), response)
		}

		if (!validateStatus(response.status)) {
			throw fail(
				parseError,
				EchoErrorCode.BAD_RESPONSE,
				response,
				getStatusMessage(response)
			)
		}

		if (hasParseError) {
			throw fail(parseError, EchoErrorCode.BAD_RESPONSE, response)
		}

		return response as EchoResponse<T>
	}
}
