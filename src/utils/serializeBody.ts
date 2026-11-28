const isBodyInit = (value: unknown): value is BodyInit =>
	typeof value === 'string' ||
	value instanceof Blob ||
	value instanceof FormData ||
	value instanceof URLSearchParams ||
	value instanceof ReadableStream ||
	value instanceof ArrayBuffer ||
	ArrayBuffer.isView(value)

export const serializeBody = (body: unknown): BodyInit | null | undefined =>
	body == null || isBodyInit(body) ? body : JSON.stringify(body)
