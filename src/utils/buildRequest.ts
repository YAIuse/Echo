import type { EchoConfig, EchoRequest } from '../types.ts'

import { buildUrl } from './buildUrl.ts'
import { serializeBody } from './serializeBody.ts'

const hasGeneratedContentType = (body: unknown) =>
	body instanceof FormData ||
	body instanceof URLSearchParams ||
	(body instanceof Blob && body.type !== '')

const withoutContentType = (headers: Record<string, string>) =>
	Object.fromEntries(
		Object.entries(headers).filter(
			([name]) => name.toLowerCase() !== 'content-type'
		)
	)

export function buildRequest(config: EchoConfig): EchoRequest {
	const { baseURL, url, params, body, headers, ...options } = config

	const request: EchoRequest = {
		...options,
		url: buildUrl(baseURL, url, params),
		...(headers && { headers: { ...headers } }),
		...(body !== undefined && { body: serializeBody(body) })
	}

	if (request.headers && hasGeneratedContentType(request.body)) {
		request.headers = withoutContentType(request.headers)
	}

	return request
}
