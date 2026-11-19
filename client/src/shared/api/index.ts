/**
 * Публичный API слоя shared/api. Снаружи импортировать только отсюда:
 *   import { chatsApi, isApiError, type ChatPublic } from '@/shared/api'
 */
export * from './endpoints'
export * from './types'
export * from './realtime'
export { LIMITS, PAGE_SIZE } from './constraints'
export {
  ApiError,
  NetworkError,
  isApiError,
  isAbortError,
  setUnauthorizedHandler,
  type RequestOptions,
} from './http'
