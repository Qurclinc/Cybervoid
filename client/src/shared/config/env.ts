/** Переменные окружения клиента (описаны в .env.example) */
export const env = {
  /** Базовый адрес бэкенда без завершающего слэша. Пусто — тот же origin (dev-прокси Vite) */
  apiUrl: (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, ''),
} as const
