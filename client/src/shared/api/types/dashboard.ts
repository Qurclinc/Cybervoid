import type { ISODateTime } from './common'

/** Точка дневной статистики для построения графиков */
export interface DailyStatPoint {
  /** Календарная дата в формате YYYY-MM-DD */
  date: string
  messages: number
  posts: number
  users: number
}

/** Сводные показатели за выбранный период */
export interface DashboardTotals {
  messages_count: number
  posts_count: number
  new_users_count: number
  total_users_count: number
  active_chats_count: number
  avg_messages_per_day: number
  avg_posts_per_day: number
}

/** Ответ эндпоинта GET /dashboard/statistics */
export interface DashboardStatistics {
  date_from: ISODateTime
  date_to: ISODateTime
  totals: DashboardTotals
  daily: DailyStatPoint[]
}

export interface DashboardStatisticsParams {
  date_from?: string
  date_to?: string
}
