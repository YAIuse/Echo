import type { EchoSearchParams } from '../types.ts'

import { toURLSearchParams } from './helpers.ts'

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

function appendSearchParams(url: string, params?: EchoSearchParams) {
	if (!params) return url

	const searchParams =
		params instanceof URLSearchParams ? params : toURLSearchParams(params)

	const added = searchParams.toString().replace(/\+/g, '%20')
	if (!added) return url

	const { path, query, hash } = splitUrl(url)
	const search = [query.slice(1), added].filter(Boolean).join('&')

	return `${path}?${search}${hash}`
}

export const buildUrl = (
	baseURL: string | undefined,
	url: string,
	params?: EchoSearchParams
) => appendSearchParams(joinBaseUrl(baseURL, url), params)
