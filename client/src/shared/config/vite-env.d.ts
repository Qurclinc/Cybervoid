/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Базовый адрес бэкенда. Пусто — тот же origin */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
