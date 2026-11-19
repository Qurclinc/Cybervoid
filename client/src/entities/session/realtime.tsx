import { createContext, useContext, useEffect, useRef } from 'react'
import type { RealtimeConnection, RealtimeEventMap, RealtimeEventType, RealtimeStatus } from '@/shared/api'

export interface RealtimeValue {
  connection: RealtimeConnection | null
  status: RealtimeStatus
}

export const RealtimeContext = createContext<RealtimeValue>({ connection: null, status: 'idle' })

export function useRealtimeStatus(): RealtimeStatus {
  return useContext(RealtimeContext).status
}

/** Подписка на событие WebSocket на время жизни компонента */
export function useRealtimeEvent<K extends RealtimeEventType>(type: K, handler: (data: RealtimeEventMap[K]) => void) {
  const { connection } = useContext(RealtimeContext)
  const ref = useRef(handler)
  useEffect(() => {
    ref.current = handler
  })
  useEffect(() => {
    if (!connection) return
    return connection.on(type, (data) => ref.current(data))
  }, [connection, type])
}
