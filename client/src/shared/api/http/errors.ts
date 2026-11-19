/**
 * Ошибки HTTP-слоя.
 * Бэкенд всегда отвечает на ошибку телом `{ "detail": string }` (AppException, HTTPException и
 * переопределённый обработчик 422), поэтому detail можно сразу показывать пользователю.
 */

/** Ответ сервера с кодом не 2xx */
export class ApiError extends Error {
  readonly status: number
  readonly detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

/** Запрос не дошёл до сервера (нет сети, сервер недоступен, CORS) */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('Сервер недоступен', { cause })
    this.name = 'NetworkError'
  }
}

/**
 * Проверка, что ошибка пришла от сервера (и при необходимости — с конкретным кодом)
 *
 * @example
 * if (isApiError(error, 404)) showNotFound()
 */
export function isApiError(error: unknown, status?: number): error is ApiError {
  return error instanceof ApiError && (status === undefined || error.status === status)
}

/** Запрос отменён через AbortSignal — такую ошибку обычно просто игнорируют */
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}
