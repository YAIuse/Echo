import type { EchoResponseType } from '../types.ts'

const isJsonType = (type: string) =>
	type === 'application/json' || type.endsWith('+json')

const isTextType = (type: string) =>
	type.startsWith('text/') ||
	type === 'application/xml' ||
	type.endsWith('+xml')

const isFormType = (type: string) =>
	type === 'multipart/form-data' || type === 'application/x-www-form-urlencoded'

const isEmptyBody = (response: Response) =>
	response.body === null ||
	response.status === 204 ||
	response.status === 205 ||
	response.headers.get('content-length') === '0'

const parseByContentType = async (response: Response) => {
	if (isEmptyBody(response)) return null

	const [mimeType = ''] = (response.headers.get('content-type') ?? '').split(
		';'
	)
	const type = mimeType.trim().toLowerCase()

	if (isJsonType(type)) return await response.json()
	if (isTextType(type)) return await response.text()
	if (isFormType(type)) return await response.formData()
	return await response.blob()
}

const parseAs = async (response: Response, responseType: EchoResponseType) => {
	switch (responseType) {
		case 'json':
			return await response.json()
		case 'text':
			return await response.text()
		case 'arrayBuffer':
			return await response.arrayBuffer()
		case 'blob':
			return await response.blob()
		case 'formData':
			return await response.formData()
		case 'stream':
			return response.body
		case 'original':
			return response
		default:
			throw new TypeError(`Unsupported responseType: ${String(responseType)}`)
	}
}

export async function parseResponse(
	response: Response,
	responseType?: EchoResponseType
) {
	if (!responseType) {
		return await parseByContentType(response).catch(() => null)
	}

	try {
		return await parseAs(response, responseType)
	} catch (error) {
		if (error instanceof TypeError) throw error

		console.warn(`Failed to parse response as ${responseType}, returning null.`)

		return null
	}
}
