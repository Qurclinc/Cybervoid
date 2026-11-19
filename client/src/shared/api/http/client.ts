import { env } from '@/shared/config'
import { ApiError, NetworkError } from './errors'

/** Префикс всех маршрутов бэкенда */
export const API_PREFIX = '/api/v1'

type QueryValue = string | number | boolean | null | undefined
/** Query-параметры. null и undefined отбрасываются */
export type QueryParams = Record<string, QueryValue>

/** Опции, доступные снаружи в каждой функции эндпоинтов */
export interface RequestOptions {
  /** Отмена запроса (например, при размонтировании компонента) */
  signal?: AbortSignal
}

interface RequestConfig extends RequestOptions {
  query?: QueryParams
  /** Тело в JSON */
  json?: unknown
  /** Тело multipart/form-data (загрузка файлов) */
  form?: FormData
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

type UnauthorizedHandler = (error: ApiError) => void
let unauthorizedHandler: UnauthorizedHandler | null = null

/**
 * Глобальная реакция на 401 (кука истекла или отсутствует): например, сброс сессии и редирект на вход.
 * Регистрируется один раз в app-слое
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

/** Собирает абсолютный (или относительный к origin) URL запроса */
export function buildUrl(path: string, query?: QueryParams): string {
  const url = `${env.apiUrl}${API_PREFIX}${path}`
  if (!query) return url

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined) params.append(key, String(value))
  }
  const search = params.toString()
  return search ? `${url}?${search}` : url
}

/** Подставляет параметр пути с экранированием */
export function segment(value: string | number): string {
  return encodeURIComponent(String(value))
}

/** Достаёт текст ошибки из ответа. Учитывает и стандартный формат FastAPI (массив ошибок) */
async function readErrorDetail(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    if (body && typeof body === 'object' && 'detail' in body) {
      const { detail } = body as { detail: unknown }
      if (typeof detail === 'string') return detail
      if (Array.isArray(detail)) {
        return detail.map((item) => (item as { msg?: string }).msg ?? String(item)).join('; ')
      }
    }
  } catch {
    // Тело не JSON (например, ответ прокси) — используем текст статуса
  }
  return response.statusText || `HTTP ${response.status}`
}

/**
 * Базовый запрос к бэкенду на fetch.
 * Авторизация — HttpOnly-кука `access_token`, поэтому всегда `credentials: 'include'`.
 *
 * @throws {ApiError} Сервер ответил кодом не 2xx
 * @throws {NetworkError} Сервер недоступен
 * @throws {DOMException} AbortError — запрос отменён через signal
 */
export async function request<T>(method: HttpMethod, path: string, config: RequestConfig = {}): Promise<T> {
  const { query, json, form, signal } = config

  const headers: Record<string, string> = { Accept: 'application/json' }
  let body: BodyInit | undefined
  if (form) {
    body = form // Content-Type с boundary проставит браузер
  } else if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body,
      signal,
      credentials: 'include',
    })
  } catch (cause) {
    if (signal?.aborted) throw cause
    throw new NetworkError(cause)
  }

  if (!response.ok) {
    const error = new ApiError(response.status, await readErrorDetail(response))
    if (response.status === 401) unauthorizedHandler?.(error)
    throw error
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** Короткие обёртки по HTTP-методам */
export const http = {
  get: <T>(path: string, config?: RequestConfig) => request<T>('GET', path, config),
  post: <T>(path: string, config?: RequestConfig) => request<T>('POST', path, config),
  put: <T>(path: string, config?: RequestConfig) => request<T>('PUT', path, config),
  delete: <T>(path: string, config?: RequestConfig) => request<T>('DELETE', path, config),
}
