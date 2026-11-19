import type { ChatMemberRole, ChatPublic, FriendshipPublic, MessagePublic, UUID } from '../types'

/**
 * События, которые сервер шлёт в WebSocket (websocket/manager.py, websocket/events.py).
 * Приходят всем затронутым онлайн-пользователям, включая автора действия (у него может быть несколько вкладок)
 */
export interface RealtimeEventMap {
  NEW_MESSAGE: MessagePublic
  EDIT_MESSAGE: MessagePublic
  DELETE_MESSAGE: { message_id: UUID; chat_id: UUID }
  /** Заявка отправлена / принята / дружба или заявка удалена — обеим сторонам */
  FRIENDSHIP_UPDATED: { action: 'request' | 'accepted' | 'removed'; friendship: FriendshipPublic; actor_id: UUID }
  /** Чат создан или вас в него добавили */
  CHAT_CREATED: { chat: ChatPublic; actor_id: UUID }
  /** Чат переименован */
  CHAT_UPDATED: { chat: ChatPublic }
  /** Чат больше недоступен: удалён, вас исключили или вы вышли (в другой вкладке) */
  CHAT_REMOVED: { chat_id: UUID; actor_id: UUID; reason: 'deleted' | 'kicked' | 'left' }
  /** Состав или роли участников изменились. user_id/role — при смене роли */
  CHAT_MEMBERS_UPDATED: { chat_id: UUID; user_id?: UUID; role?: ChatMemberRole; actor_id?: UUID }
  /** Друг опубликовал пост */
  POST_CREATED: { post_id: UUID; author_id: UUID }
}

export type RealtimeEventType = keyof RealtimeEventMap

/** Сообщение сокета: { type, data } */
export type RealtimeEvent = {
  [K in RealtimeEventType]: { type: K; data: RealtimeEventMap[K] }
}[RealtimeEventType]

const EVENT_TYPES: ReadonlySet<string> = new Set<RealtimeEventType>([
  'NEW_MESSAGE',
  'EDIT_MESSAGE',
  'DELETE_MESSAGE',
  'FRIENDSHIP_UPDATED',
  'CHAT_CREATED',
  'CHAT_UPDATED',
  'CHAT_REMOVED',
  'CHAT_MEMBERS_UPDATED',
  'POST_CREATED',
])

/** Разбирает входящий кадр. Неизвестные события отбрасываются (null) */
export function parseRealtimeEvent(raw: string): RealtimeEvent | null {
  try {
    const event: unknown = JSON.parse(raw)
    if (event && typeof event === 'object' && EVENT_TYPES.has((event as { type?: string }).type ?? '')) {
      return event as RealtimeEvent
    }
  } catch {
    // Не JSON — игнорируем
  }
  return null
}
