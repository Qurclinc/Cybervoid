import { useSyncExternalStore } from 'react'
import type { MessagePublic, UUID } from '@/shared/api'

/**
 * Клиентская активность чатов: последнее известное сообщение и непрочитанные.
 * На бэкенде нет состояния прочтения, поэтому счётчик ведётся по событиям NEW_MESSAGE в этой вкладке.
 */
interface ActivityState {
  last: Record<UUID, MessagePublic>
  unread: Record<UUID, number>
  active: UUID | null
}
let state: ActivityState = { last: {}, unread: {}, active: null }
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const chatActivity = {
  /** Новое сообщение (realtime или своя отправка) */
  onMessage(msg: MessagePublic, me: UUID) {
    const prev = state.last[msg.chat_id]
    const newer = !prev || prev.created_at <= msg.created_at
    const unread = { ...state.unread }
    if (msg.sender_id !== me && msg.chat_id !== state.active) unread[msg.chat_id] = (unread[msg.chat_id] ?? 0) + 1
    state = { ...state, last: newer ? { ...state.last, [msg.chat_id]: msg } : state.last, unread }
    emit()
  },
  /** Последнее сообщение из загруженной истории */
  setLast(msg: MessagePublic) {
    const prev = state.last[msg.chat_id]
    if (prev && prev.created_at >= msg.created_at && prev.id !== msg.id) return
    state = { ...state, last: { ...state.last, [msg.chat_id]: msg } }
    emit()
  },
  onDelete(chatId: UUID, messageId: UUID) {
    if (state.last[chatId]?.id !== messageId) return
    const last = { ...state.last }
    delete last[chatId]
    state = { ...state, last }
    emit()
  },
  /** Чат удалён / недоступен */
  forget(chatId: UUID) {
    const last = { ...state.last }
    const unread = { ...state.unread }
    delete last[chatId]
    delete unread[chatId]
    state = { ...state, last, unread }
    emit()
  },
  setActive(chatId: UUID | null) {
    const unread = { ...state.unread }
    if (chatId) delete unread[chatId]
    state = { ...state, active: chatId, unread }
    emit()
  },
  reset() {
    state = { last: {}, unread: {}, active: null }
    emit()
  },
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export function useChatActivity(): ActivityState {
  return useSyncExternalStore(subscribe, () => state)
}

export function totalUnread(s: ActivityState): number {
  return Object.values(s.unread).reduce((a, b) => a + b, 0)
}

const CHATS_CHANGED = 'cv:chats-changed'

/** Сигнал «список чатов изменился» (создан, удалён, переименован, нас добавили/исключили) */
export function notifyChatsChanged() {
  window.dispatchEvent(new Event(CHATS_CHANGED))
}

/** Подписка на изменение списка чатов */
export function onChatsChanged(cb: () => void): () => void {
  window.addEventListener(CHATS_CHANGED, cb)
  return () => window.removeEventListener(CHATS_CHANGED, cb)
}
