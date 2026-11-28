import {
	getMimeType,
	isPlainObject,
	iterateEntries,
	type PlainObject,
	stringifyValue,
	toURLSearchParams
} from './helpers.ts'

const FORM_URLENCODED = 'application/x-www-form-urlencoded'
const FORM_DATA = 'multipart/form-data'

export type SerializedBody = {
	body: BodyInit | null | undefined
	isJson: boolean
}

const isBlob = (value: unknown): value is Blob =>
	typeof Blob !== 'undefined' && value instanceof Blob

export const isFormData = (value: unknown): value is FormData =>
	typeof FormData !== 'undefined' && value instanceof FormData

const isURLSearchParams = (value: unknown): value is URLSearchParams =>
	typeof URLSearchParams !== 'undefined' && value instanceof URLSearchParams

const isReadableStream = (value: unknown): value is ReadableStream =>
	typeof ReadableStream !== 'undefined' && value instanceof ReadableStream

const isBodyInit = (value: unknown): value is BodyInit =>
	typeof value === 'string' ||
	isBlob(value) ||
	isFormData(value) ||
	isURLSearchParams(value) ||
	isReadableStream(value) ||
	value instanceof ArrayBuffer ||
	ArrayBuffer.isView(value)

const toFormData = (record: PlainObject) => {
	const result = new FormData()

	for (const [key, item] of iterateEntries(record)) {
		if (isBlob(item)) result.append(key, item)
		else result.append(key, stringifyValue(key, item))
	}

	return result
}

const serializeByType = (body: unknown, type: string): SerializedBody => {
	if (type === FORM_URLENCODED || type === FORM_DATA) {
		if (!isPlainObject(body)) {
			throw new TypeError(`Body for "${type}" must be a plain object`)
		}
		return {
			body: type === FORM_DATA ? toFormData(body) : toURLSearchParams(body),
			isJson: false
		}
	}

	const json = JSON.stringify(body)

	return { body: json, isJson: json !== undefined }
}

export const serializeBody = (
	body: unknown,
	contentType = ''
): SerializedBody => {
	if (body === null || body === undefined || isBodyInit(body)) {
		return { body, isJson: false }
	}

	try {
		return serializeByType(body, getMimeType(contentType))
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error)
		throw new TypeError(`Failed to serialize request body: ${reason}`, {
			cause: error
		})
	}
}
