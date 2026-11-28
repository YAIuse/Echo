import type { EchoSearchParams } from '../types.ts'

const ABSOLUTE_URL = /^([a-z][a-z\d+\-.]*:)?\/\//i

function splitAtFirst(str: string, separator: string): [string, string] {
	const index = str.indexOf(separator)
	return index === -1 ? [str, ''] : [str.slice(0, index), str.slice(index)]
}

function splitUrl(url: string) {
	const [beforeHash, hash] = splitAtFirst(url, '#')
	const [path, query] = splitAtFirst(beforeHash, '?')

	return { path, query, hash }
}

function joinBaseUrl(baseURL: string | undefined, url: string) {
	if (!baseURL || ABSOLUTE_URL.test(url)) return url

	return `${baseURL.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`
}

function trimTrailingSlash(url: string) {
	const { path, query, hash } = splitUrl(url)

	return `${path.replace(/(.)\/+$/, '$1')}${query}${hash}`
}

function appendSearchParams(url: string, params?: EchoSearchParams) {
	if (!params) return url

	const { path, query, hash } = splitUrl(url)
	const added = new URLSearchParams()

	for (const [key, value] of Object.entries(params)) {
		for (const item of Array.isArray(value) ? value : [value]) {
			if (item != null && item !== '') added.append(key, String(item))
		}
	}

	const search = [query.slice(1), added.toString().replace(/\+/g, '%20')]
		.filter(Boolean)
		.join('&')

	return `${path}${search ? `?${search}` : ''}${hash}`
}

export const buildUrl = (
	baseURL: string | undefined,
	url: string,
	params?: EchoSearchParams
) => appendSearchParams(trimTrailingSlash(joinBaseUrl(baseURL, url)), params)
