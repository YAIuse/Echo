import { describe, expect, it } from 'vitest'

import { buildUrl } from '../../src/utils/buildUrl.ts'

const API_URL = 'https://example.com/api'
const RESOURCE_URL = `${API_URL}/v1/resource`

describe('buildUrl', () => {
	describe('joining baseURL and url', () => {
		it.each([
			{
				name: 'joins with a single slash when both sides have a slash',
				baseURL: `${API_URL}/`,
				url: '/v1/resource',
				expected: RESOURCE_URL
			},
			{
				name: 'adds a slash when neither side has one',
				baseURL: API_URL,
				url: 'v1/resource',
				expected: RESOURCE_URL
			},
			{
				name: 'collapses repeated slashes at the join',
				baseURL: `${API_URL}//`,
				url: '/v1/resource',
				expected: RESOURCE_URL
			},
			{
				name: 'supports a relative baseURL',
				baseURL: '/api',
				url: 'v1/resource',
				expected: '/api/v1/resource'
			},
			{
				name: 'treats the root baseURL "/" as empty',
				baseURL: '/',
				url: '/api/v1/resource',
				expected: '/api/v1/resource'
			},
			{
				name: 'uses url as is when baseURL is undefined',
				baseURL: undefined,
				url: '/api/v1/resource',
				expected: '/api/v1/resource'
			},
			{
				name: 'uses url as is when baseURL is an empty string',
				baseURL: '',
				url: 'api/v1/resource',
				expected: 'api/v1/resource'
			},
			{
				name: 'does not decode or validate malformed urls',
				baseURL: `${API_URL}/`,
				url: '/%%invalid-url',
				expected: `${API_URL}/%%invalid-url`
			},
			{
				name: 'does not treat "://" inside the query string as an absolute url',
				baseURL: API_URL,
				url: '/login?next=https://other.com/path',
				expected: `${API_URL}/login?next=https://other.com/path`
			}
		])('$name', ({ baseURL, url, expected }) => {
			expect(buildUrl(baseURL, url)).toBe(expected)
		})

		it.each([
			{
				name: 'absolute url',
				url: 'https://another-site.com/v1/resource',
				expected: 'https://another-site.com/v1/resource'
			},
			{
				name: 'absolute url with a custom scheme',
				url: 'ws://another-site.com/socket',
				expected: 'ws://another-site.com/socket'
			},
			{
				name: 'absolute url with an uppercase scheme',
				url: 'HTTPS://another-site.com/v1/resource',
				expected: 'HTTPS://another-site.com/v1/resource'
			},
			{
				name: 'protocol-relative url',
				url: '//cdn.another-site.com/file',
				expected: '//cdn.another-site.com/file'
			}
		])('ignores baseURL for $name', ({ url, expected }) => {
			expect(buildUrl(API_URL, url)).toBe(expected)
		})
	})

	describe('trailing slash', () => {
		it.each([
			{
				name: 'preserves a single trailing slash',
				baseURL: API_URL,
				url: '/v1/resource/',
				expected: `${RESOURCE_URL}/`
			},
			{
				name: 'preserves repeated trailing slashes',
				baseURL: API_URL,
				url: '/v1/resource///',
				expected: `${RESOURCE_URL}///`
			},
			{
				name: 'preserves the slash after the origin',
				baseURL: undefined,
				url: 'https://example.com/',
				expected: 'https://example.com/'
			},
			{
				name: 'preserves the trailing slash when url is empty',
				baseURL: `${API_URL}/`,
				url: '',
				expected: `${API_URL}/`
			},
			{
				name: 'keeps the root path "/" of a relative url',
				baseURL: undefined,
				url: '/',
				expected: '/'
			},
			{
				name: 'keeps the root path "/" when baseURL is "/"',
				baseURL: '/',
				url: '/',
				expected: '/'
			}
		])('$name', ({ baseURL, url, expected }) => {
			expect(buildUrl(baseURL, url)).toBe(expected)
		})
	})

	describe('query string and hash in url', () => {
		it.each([
			{
				name: 'keeps the query string',
				url: '/v1/resource?existing=1&search=test',
				expected: `${RESOURCE_URL}?existing=1&search=test`
			},
			{
				name: 'keeps the hash',
				url: '/v1/resource#section',
				expected: `${RESOURCE_URL}#section`
			},
			{
				name: 'keeps both the query string and the hash',
				url: '/v1/resource?existing=1#section',
				expected: `${RESOURCE_URL}?existing=1#section`
			},
			{
				name: 'preserves the trailing slash before the query string',
				url: '/v1/resource/?existing=1',
				expected: `${RESOURCE_URL}/?existing=1`
			},
			{
				name: 'preserves the trailing slash before the hash',
				url: '/v1/resource/#section',
				expected: `${RESOURCE_URL}/#section`
			},
			{
				name: 'preserves the trailing slash before the query string and the hash',
				url: '/v1/resource/?existing=1#section',
				expected: `${RESOURCE_URL}/?existing=1#section`
			},
			{
				name: 'does not touch slashes inside the query string and the hash',
				url: '/v1/resource?redirect=/home/#/section/',
				expected: `${RESOURCE_URL}?redirect=/home/#/section/`
			}
		])('$name', ({ url, expected }) => {
			expect(buildUrl(API_URL, url)).toBe(expected)
		})
	})

	describe('search params', () => {
		const build = (params?: Parameters<typeof buildUrl>[2]) =>
			buildUrl(undefined, RESOURCE_URL, params)

		describe('serialization', () => {
			it.each([
				{
					name: 'strings and numbers',
					params: { search: 'test', page: 10 },
					expected: '?search=test&page=10'
				},
				{
					name: 'empty string, zero and false',
					params: { count: 0, enabled: false, search: '' },
					expected: '?count=0&enabled=false&search='
				},
				{
					name: 'arrays as repeated keys',
					params: { tags: ['foo', 'bar'] },
					expected: '?tags=foo&tags=bar'
				}
			])('serializes $name', ({ params, expected }) => {
				expect(build(params)).toBe(`${RESOURCE_URL}${expected}`)
			})
		})

		describe('skipped values', () => {
			it.each([
				{
					name: 'undefined and null',
					params: { search: 'test', tag: undefined, extra: null },
					expected: '?search=test'
				},
				{
					name: 'undefined and null inside arrays',
					params: { tags: ['foo', '', 'bar', undefined, null, 'baz'] },
					expected: '?tags=foo&tags=&tags=bar&tags=baz'
				}
			])('skips $name', ({ params, expected }) => {
				expect(build(params)).toBe(`${RESOURCE_URL}${expected}`)
			})

			it('skips inherited properties', () => {
				const params = Object.create({ inherited: 'value' })
				params.own = 'ownValue'

				expect(build(params)).toBe(`${RESOURCE_URL}?own=ownValue`)
			})

			it.each([
				{ name: 'params is undefined', params: undefined },
				{ name: 'params is an empty object', params: {} },
				{
					name: 'every value is skipped',
					params: { tags: [], value: null, count: undefined }
				}
			])('adds no query string when $name', ({ params }) => {
				expect(build(params)).toBe(RESOURCE_URL)
			})
		})

		describe('encoding', () => {
			it.each([
				{
					name: 'spaces as %20 and reserved characters',
					params: { search: 'hello world & test' },
					expected: '?search=hello%20world%20%26%20test'
				},
				{
					name: 'a literal plus as %2B',
					params: { search: 'a+b' },
					expected: '?search=a%2Bb'
				},
				{
					name: 'non-ASCII characters',
					params: { search: 'привет' },
					expected: '?search=%D0%BF%D1%80%D0%B8%D0%B2%D0%B5%D1%82'
				},
				{
					name: 'keys',
					params: { 'a b&c': 1 },
					expected: '?a%20b%26c=1'
				}
			])('encodes $name', ({ params, expected }) => {
				expect(build(params)).toBe(`${RESOURCE_URL}${expected}`)
			})
		})

		describe('merging with the query string and hash of url', () => {
			it.each([
				{
					name: 'appends params to the existing query string',
					url: `${RESOURCE_URL}?search=test`,
					params: { page: 2 },
					expected: `${RESOURCE_URL}?search=test&page=2`
				},
				{
					name: 'keeps an existing key instead of overriding it',
					url: `${RESOURCE_URL}?search=old`,
					params: { search: 'new' },
					expected: `${RESOURCE_URL}?search=old&search=new`
				},
				{
					name: 'keeps the hash',
					url: `${RESOURCE_URL}#section`,
					params: { page: 2 },
					expected: `${RESOURCE_URL}?page=2#section`
				},
				{
					name: 'preserves the trailing slash and keeps the query string and the hash',
					url: `${RESOURCE_URL}/?search=test#section`,
					params: { page: 2 },
					expected: `${RESOURCE_URL}/?search=test&page=2#section`
				},
				{
					name: 'keeps the existing query string as is, without re-encoding',
					url: `${RESOURCE_URL}?flag&q=a+b%20c`,
					params: { page: 2 },
					expected: `${RESOURCE_URL}?flag&q=a+b%20c&page=2`
				},
				{
					name: 'handles an empty query string ("?") in url',
					url: `${RESOURCE_URL}?`,
					params: { page: 2 },
					expected: `${RESOURCE_URL}?page=2`
				},
				{
					name: 'keeps the root path "/" of a relative url',
					url: '/',
					params: { page: 2 },
					expected: '/?page=2'
				}
			])('$name', ({ url, params, expected }) => {
				expect(buildUrl(undefined, url, params)).toBe(expected)
			})
		})

		describe('URLSearchParams', () => {
			it('uses URLSearchParams instance directly', () => {
				const params = new URLSearchParams()
				params.append('tag', 'foo')
				params.append('tag', 'bar')
				params.append('search', 'hello world')

				expect(build(params)).toBe(
					`${RESOURCE_URL}?tag=foo&tag=bar&search=hello%20world`
				)
			})

			it('adds no query string when URLSearchParams is empty', () => {
				expect(build(new URLSearchParams())).toBe(RESOURCE_URL)
			})
		})

		it('preserves an empty query string when params are empty', () => {
			expect(buildUrl(undefined, `${RESOURCE_URL}?`, {})).toBe(
				`${RESOURCE_URL}?`
			)
		})

		it('works together with baseURL', () => {
			const result = buildUrl(`${API_URL}/`, '/v1/resource/#section', {
				page: 2
			})

			expect(result).toBe(`${RESOURCE_URL}/?page=2#section`)
		})
	})
})
