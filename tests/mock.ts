import { expect, vi } from 'vitest'

export const fetchMock = vi.fn<typeof fetch>()

export const fetchCall = (index = 0) => {
	const call = fetchMock.mock.calls[index]
	if (!call) {
		throw new Error(`Expected fetch call #${index}, but it was not made`)
	}
	const [url, init = {}] = call
	return { url, init }
}

export const expectFetchCalledWith = (
	path?: string,
	object?: object,
	times: number = 1
) => {
	expect(fetchMock).toHaveBeenCalledTimes(times)
	expect(fetchMock).toHaveBeenCalledWith(
		path ?? expect.any(String),
		object ? expect.objectContaining(object) : expect.any(Object)
	)
}

export const mockFetchOnce = (
	body: BodyInit | null = null,
	init?: ResponseInit
) => fetchMock.mockResolvedValueOnce(new Response(body, init))

export const jsonInit = (init: ResponseInit = {}): ResponseInit => ({
	...init,
	headers: { 'content-type': 'application/json', ...init.headers }
})

export const mockFetchJsonOnce = (
	body: BodyInit | object | null = null,
	init?: ResponseInit
) =>
	fetchMock.mockResolvedValueOnce(
		new Response(
			typeof body === 'string' ? body : JSON.stringify(body),
			jsonInit(init)
		)
	)

export const mockFetchJsonSuccessOnce = () =>
	fetchMock.mockResolvedValueOnce(
		new Response(
			JSON.stringify({ ok: true }),
			jsonInit({ status: 200, statusText: 'OK' })
		)
	)

export const mockFetchJsonFailedOnce = () =>
	fetchMock.mockResolvedValueOnce(
		new Response(
			JSON.stringify({ message: 'Not Found' }),
			jsonInit({ status: 404, statusText: 'Not Found' })
		)
	)

export const mockFetchRejectOnce = (
	error: unknown = new Error('Network Error')
) => fetchMock.mockRejectedValueOnce(error)
