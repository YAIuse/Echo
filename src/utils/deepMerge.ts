type PlainObject = Record<string, unknown>

const isPlainObject = (value: unknown): value is PlainObject => {
	if (value === null || typeof value !== 'object') return false
	const proto = Object.getPrototypeOf(value)
	return proto === Object.prototype || proto === null
}

const clonePlain = <T>(value: T): T => {
	if (!isPlainObject(value)) return value

	return Object.fromEntries(
		Object.entries(value)
			.filter(([key]) => key !== '__proto__')
			.map(([key, item]) => [key, clonePlain(item)])
	) as T
}

type DeepMerge<T, S> = {
	[K in keyof T | keyof S]: K extends keyof S
		? K extends keyof T
			? T[K] extends PlainObject
				? S[K] extends PlainObject
					? DeepMerge<T[K], S[K]>
					: S[K]
				: S[K]
			: S[K]
		: K extends keyof T
			? T[K]
			: never
}

function mergeInto(target: PlainObject, source: PlainObject): PlainObject {
	for (const [key, sourceValue] of Object.entries(source)) {
		if (key === '__proto__') continue

		const targetValue = target[key]

		target[key] =
			isPlainObject(targetValue) && isPlainObject(sourceValue)
				? mergeInto(targetValue, sourceValue)
				: clonePlain(sourceValue)
	}

	return target
}

export function deepMerge<T extends object, S extends object>(
	target: T,
	source: S
): DeepMerge<T, S> {
	const result = clonePlain({ ...target }) as PlainObject

	return mergeInto(result, source as PlainObject) as DeepMerge<T, S>
}
