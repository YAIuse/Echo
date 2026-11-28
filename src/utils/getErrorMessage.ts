const DEFAULT_MESSAGE = 'Unexpected error'

const isNonEmptyString = (value: unknown): value is string =>
	typeof value === 'string' && value !== ''

export function getErrorMessage(
	error: unknown,
	fallback = DEFAULT_MESSAGE
): string {
	if (isNonEmptyString(error)) return error

	if (typeof error === 'object' && error !== null && 'message' in error) {
		const { message } = error

		if (isNonEmptyString(message)) return message

		if (Array.isArray(message)) {
			const text = message.filter(isNonEmptyString).join(', ')

			if (text) return text
		}
	}

	return fallback
}
