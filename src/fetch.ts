import { EchoError } from './error.ts'
import type { EchoConfig, EchoRequest, EchoResponse } from './types.ts'
import { getErrorMessage } from './utils/getErrorMessage.ts'
import { parseResponse } from './utils/parseResponse.ts'

export class EchoFetch {
	protected send = async <T>(
		config: EchoConfig,
		request: EchoRequest
	): Promise<EchoResponse<T>> => {
		const fetchResponse = await fetch(request.url, request)
		const data = await parseResponse(fetchResponse, request.responseType)
		const { ok, status, statusText, headers } = fetchResponse

		const response: EchoResponse<T> = {
			data,
			status,
			statusText,
			headers: Object.fromEntries(headers),
			config,
			request
		}

		if (!ok) {
			const fallbackMessage =
				statusText || `Request failed with status code ${status}`

			throw new EchoError(
				getErrorMessage(data, fallbackMessage),
				config,
				request,
				response
			)
		}

		return response
	}
}
