const DEFAULT_MESSAGE = 'Unexpected error'
const MAX_MESSAGE_LENGTH = 200

const isUsableMessage = (value: unknown): value is string =>
	typeof value === 'string' &&
	value.trim() !== '' &&
	value.length <= MAX_MESSAGE_LENGTH

export function getErrorMessage(
	error: unknown,
	fallback = DEFAULT_MESSAGE
): string {
	if (isUsableMessage(error)) return error

	if (typeof error === 'object' && error !== null && 'message' in error) {
		const { message } = error

		if (isUsableMessage(message)) return message
		if (Array.isArray(message)) {
			const text = message.filter(isUsableMessage).join(', ')
			if (text) return text
		}
	}

	return fallback
}
