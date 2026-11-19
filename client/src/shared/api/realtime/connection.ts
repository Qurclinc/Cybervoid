import { env } from '@/shared/config'
import { API_PREFIX } from '../http'
import { parseRealtimeEvent, type RealtimeEventMap, type RealtimeEventType } from './events'

export type RealtimeStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed'

type Handler<K extends RealtimeEventType> = (data: RealtimeEventMap[K]) => void
type Unsubscribe = () => void

export interface RealtimeConnectionOptions {
  /** Вызывается при каждой смене состояния (индикатор «в сети / переподключение») */
  onStatusChange?: (status: RealtimeStatus) => void
  /** Предел попыток переподключения подряд. По умолчанию без ограничения */
  maxReconnectAttempts?: number
}

export interface RealtimeConnection {
  /** Открыть соединение (повторный вызов при открытом соединении ничего не делает) */
  connect(): void
  /** Закрыть соединение и прекратить переподключения (выход из аккаунта) */
  disconnect(): void
  /** Подписка на событие. Возвращает функцию отписки (удобно для useEffect) */
  on<K extends RealtimeEventType>(type: K, handler: Handler<K>): Unsubscribe
  readonly status: RealtimeStatus
}

/** Пинг раз в 25 с: прокси (nginx) закрывают «молчащие» соединения по таймауту */
const PING_MS = 25_000
const BASE_DELAY_MS = 1_000
const MAX_DELAY_MS = 30_000

/**
 * Адрес /api/v1/ws. Авторизация — та же HttpOnly-кука, браузер приложит её сам
 * (сервер также принимает ?token=, но куку из JS не прочитать, поэтому он не нужен)
 */
export function buildRealtimeUrl(): string {
  const base = env.apiUrl || window.location.origin
  const url = new URL(`${base}${API_PREFIX}/ws`)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

/**
 * Соединение с сервером реального времени. Одно на приложение, открывается после входа.
 * При обрыве переподключается с экспоненциальной задержкой (1 с → 30 с).
 * Отказ в авторизации сервер даёт ещё на рукопожатии, и браузер видит обычный обрыв —
 * поэтому подключаться стоит только при активной сессии
 */
export function createRealtimeConnection(options: RealtimeConnectionOptions = {}): RealtimeConnection {
  const { onStatusChange, maxReconnectAttempts = Infinity } = options
  const handlers = new Map<RealtimeEventType, Set<(data: unknown) => void>>()

  let socket: WebSocket | null = null
  let status: RealtimeStatus = 'idle'
  let attempts = 0
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined
  let manuallyClosed = false
  let pingTimer: ReturnType<typeof setInterval> | undefined

  const setStatus = (next: RealtimeStatus) => {
    status = next
    onStatusChange?.(next)
  }

  const scheduleReconnect = () => {
    if (manuallyClosed || attempts >= maxReconnectAttempts) {
      setStatus('closed')
      return
    }
    const delay = Math.min(BASE_DELAY_MS * 2 ** attempts, MAX_DELAY_MS)
    attempts += 1
    setStatus('reconnecting')
    reconnectTimer = setTimeout(open, delay)
  }

  function open() {
    socket = new WebSocket(buildRealtimeUrl())
    setStatus(attempts === 0 ? 'connecting' : 'reconnecting')

    socket.onopen = () => {
      attempts = 0
      setStatus('open')
      clearInterval(pingTimer)
      pingTimer = setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) socket.send('ping')
      }, PING_MS)
    }
    socket.onmessage = (frame: MessageEvent<string>) => {
      const event = parseRealtimeEvent(frame.data)
      if (!event) return
      handlers.get(event.type)?.forEach((handler) => handler(event.data))
    }
    socket.onclose = () => {
      clearInterval(pingTimer)
      socket = null
      scheduleReconnect()
    }
  }

  return {
    connect() {
      if (socket) return
      manuallyClosed = false
      attempts = 0
      open()
    },
    disconnect() {
      manuallyClosed = true
      clearTimeout(reconnectTimer)
      clearInterval(pingTimer)
      socket?.close()
      socket = null
      setStatus('closed')
    },
    on(type, handler) {
      const set = handlers.get(type) ?? new Set()
      set.add(handler as (data: unknown) => void)
      handlers.set(type, set)
      return () => set.delete(handler as (data: unknown) => void)
    },
    get status() {
      return status
    },
  }
}
