import type { EchoConfig, EchoCreateConfig } from '../types.ts'

import { isPlainObject, normalizeHeaders, type PlainObject } from './helpers.ts'

const clonePlain = <T>(value: T): T => {
	if (Array.isArray(value)) return value.map(clonePlain) as T
	if (!isPlainObject(value)) return value

	return Object.fromEntries(
		Object.entries(value)
			.filter(([key]) => key !== '__proto__')
			.map(([key, item]) => [key, clonePlain(item)])
	) as T
}

function mergeInto(target: PlainObject, source: PlainObject): PlainObject {
	for (const [key, sourceValue] of Object.entries(source)) {
		if (key === '__proto__') continue
		if (sourceValue === undefined) continue

		const targetValue = target[key]

		target[key] =
			isPlainObject(targetValue) && isPlainObject(sourceValue)
				? mergeInto(targetValue, sourceValue)
				: clonePlain(sourceValue)
	}

	return target
}

const lowerHeaders = <T extends EchoCreateConfig>(config: T): T =>
	config.headers
		? { ...config, headers: normalizeHeaders(config.headers) }
		: config

export function mergeConfig<T extends EchoCreateConfig>(
	target: EchoCreateConfig,
	source: T
) {
	const { body, ...rest } = lowerHeaders(source) as T & Pick<EchoConfig, 'body'>
	const merged = mergeInto(
		clonePlain({ ...lowerHeaders(target) }) as PlainObject,
		rest as PlainObject
	)

	return (
		body === undefined ? merged : { ...merged, body }
	) as EchoCreateConfig & T
}
