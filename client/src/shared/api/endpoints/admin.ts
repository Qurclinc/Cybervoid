import { http, type RequestOptions } from '../http'
import type { DashboardStatistics, DashboardStatisticsParams } from '../types'

/** Административная статистика. Роутер бэкенда: api/v1/dashboard.py */
export const adminApi = {
  /**
   * Метрики сообщений, публикаций и пользователей за заданный период (один запрос, без WebSocket)
   * @throws 400 — некорректный диапазон дат; 403 — нет прав администратора
   */
  getStatistics: (params: DashboardStatisticsParams = {}, options?: RequestOptions) =>
    http.get<DashboardStatistics>('/dashboard/statistics', {
      query: { ...params },
      ...options,
    }),
}
