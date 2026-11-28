export type PlainObject = Record<string, unknown>

export const isPlainObject = (value: unknown): value is PlainObject => {
	if (value === null || typeof value !== 'object') return false
	const proto = Object.getPrototypeOf(value)
	return proto === Object.prototype || proto === null
}

export const normalizeHeaders = (headers?: Record<string, string>) =>
	headers &&
	Object.fromEntries(
		Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value])
	)

export const getMimeType = (contentType?: string | null) => {
	const [mimeType = ''] = (contentType ?? '').split(';')
	return mimeType.trim().toLowerCase()
}

const PRIMITIVES = new Set(['string', 'number', 'boolean', 'bigint'])

export const stringifyValue = (key: string, value: unknown): string => {
	if (value instanceof Date) return value.toISOString()
	if (!PRIMITIVES.has(typeof value)) {
		throw new TypeError(
			`Unsupported value for "${key}": expected primitive or Date, got ${value === null ? 'null' : typeof value}`
		)
	}
	return String(value)
}

export function* iterateEntries(record: object): Generator<[string, unknown]> {
	for (const [key, value] of Object.entries(record)) {
		for (const item of Array.isArray(value) ? value : [value]) {
			if (item != null) yield [key, item]
		}
	}
}

export const toURLSearchParams = (record: object) => {
	const result = new URLSearchParams()
	for (const [key, item] of iterateEntries(record)) {
		result.append(key, stringifyValue(key, item))
	}
	return result
}
