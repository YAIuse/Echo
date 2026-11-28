import type { EchoResponseType } from '../types.ts'

import { getMimeType } from './helpers.ts'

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

const parseJsonStrict = async (response: Response) => {
	const text = await response.text()
	return text === '' ? null : JSON.parse(text)
}

const parseJsonLoose = async (response: Response) => {
	const text = await response.text()
	if (text === '') return null

	try {
		return JSON.parse(text)
	} catch {
		return text
	}
}

const parseByContentType = async (response: Response) => {
	if (isEmptyBody(response)) return null

	const type = getMimeType(response.headers.get('content-type'))

	if (isJsonType(type)) return await parseJsonLoose(response)
	if (isTextType(type)) return await response.text()
	if (isFormType(type)) return await response.formData()
	return await response.blob()
}

const parsers: Record<EchoResponseType, (response: Response) => unknown> = {
	json: parseJsonStrict,
	text: response => response.text(),
	arrayBuffer: response => response.arrayBuffer(),
	blob: response => response.blob(),
	formData: response => response.formData(),
	stream: response => response.body,
	original: response => response
}

export function assertResponseType(responseType?: EchoResponseType) {
	if (responseType !== undefined && !Object.hasOwn(parsers, responseType)) {
		throw new TypeError(`Unsupported responseType: ${String(responseType)}`)
	}
}

export async function parseResponse(
	response: Response,
	responseType?: EchoResponseType
): Promise<any> {
	if (responseType === undefined) return await parseByContentType(response)
	assertResponseType(responseType)
	return await parsers[responseType](response)
}
