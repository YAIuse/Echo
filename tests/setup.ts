import { afterEach, beforeEach, vi } from 'vitest'

import { fetchMock } from './mock.ts'

beforeEach(() => {
	fetchMock.mockReset()
	vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
	vi.restoreAllMocks()
	vi.unstubAllGlobals()
})
