import type { EchoConfig, EchoRequest } from '../types.ts'

import { buildUrl } from './buildUrl.ts'
import { normalizeHeaders } from './helpers.ts'
import {
	isFormData,
	serializeBody,
	type SerializedBody
} from './serializeBody.ts'

type HeadersRecord = Record<string, string>

const CONTENT_TYPE = 'content-type'

const buildHeaders = (
	headers: HeadersRecord | undefined,
	{ body, isJson }: SerializedBody
) => {
	if (isFormData(body)) {
		if (!headers) return headers
		const { [CONTENT_TYPE]: _removed, ...rest } = headers
		return Object.keys(rest).length > 0 ? rest : undefined
	}

	if (isJson && headers?.[CONTENT_TYPE] === undefined) {
		return { ...headers, [CONTENT_TYPE]: 'application/json' }
	}

	return headers
}

export function buildRequest({
	baseURL,
	url,
	params,
	headers,
	body,
	...options
}: EchoConfig): EchoRequest {
	const normalized = normalizeHeaders(headers)
	const serialized = serializeBody(body, normalized?.[CONTENT_TYPE])
	const finalHeaders = buildHeaders(normalized, serialized)

	return {
		...options,
		url: buildUrl(baseURL, url, params),
		...(finalHeaders && { headers: finalHeaders }),
		...(serialized.body !== undefined && { body: serialized.body })
	}
}
