type ValueOf<T> = T[keyof T]

// ----Enum

export const EchoErrorCode = {
	NETWORK: 'ERR_NETWORK',
	CANCELED: 'ERR_CANCELED',
	TIMEOUT: 'ERR_TIMEOUT',
	BAD_RESPONSE: 'ERR_BAD_RESPONSE'
} as const
export type EchoErrorCode = ValueOf<typeof EchoErrorCode>

export const EchoMethod = {
	GET: 'GET',
	POST: 'POST',
	PUT: 'PUT',
	PATCH: 'PATCH',
	DELETE: 'DELETE',
	HEAD: 'HEAD',
	OPTIONS: 'OPTIONS'
} as const
export type EchoMethod = ValueOf<typeof EchoMethod>

export const EchoResponseType = {
	JSON: 'json',
	TEXT: 'text',
	ARRAY_BUFFER: 'arrayBuffer',
	BLOB: 'blob',
	FORM_DATA: 'formData',
	STREAM: 'stream',
	ORIGINAL: 'original'
} as const
export type EchoResponseType = ValueOf<typeof EchoResponseType>

export const EchoInterceptorsType = {
	REQUEST: 'request',
	RESPONSE: 'response'
} as const
export type EchoInterceptorsType = ValueOf<typeof EchoInterceptorsType>

// ----Common

export type EchoSearchParams = URLSearchParams | Record<string, any>

// ----Config

export type EchoConfig = Omit<RequestInit, 'method' | 'headers' | 'body'> & {
	method: EchoMethod
	url: string
	baseURL?: string
	params?: EchoSearchParams
	headers?: Record<string, string>
	responseType?: EchoResponseType
	timeout?: number
	validateStatus?: (status: number) => boolean
	body?: any
}

// ----Request

export type EchoRequest = Omit<EchoConfig, 'baseURL' | 'params'>

export type EchoRequestOptions = Omit<EchoConfig, 'url' | 'method' | 'body'>
export type EchoCreateConfig = EchoRequestOptions

// ----Response

export type EchoResponse<T = any> = {
	data: T
	status: number
	statusText: string
	headers: Record<string, string>
	config: EchoConfig
	request: EchoRequest
}

// ---Error

export type EchoErrorOptions = ErrorOptions & { code?: EchoErrorCode }

// ----Interceptors

export type EchoInterceptor<T> = {
	onFulfilled?: null | ((value: T) => T | Promise<T>)
	onRejected?: null | ((error: unknown) => any)
}

type InterceptorMap<T> = Map<string, EchoInterceptor<T>>

export type EchoRequestInterceptors = InterceptorMap<EchoRequest>
export type EchoResponseInterceptors = InterceptorMap<EchoResponse>
