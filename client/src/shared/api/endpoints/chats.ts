import { http, segment, type RequestOptions } from '../http'
import type { ChatCreatePublic, ChatPublic, ChatUpdate, UUID } from '../types'

/** Чаты. Роутер бэкенда: api/v1/chat/chat.py */
export const chatsApi = {
  /** Все чаты текущего пользователя */
  list: (options?: RequestOptions) =>
    http.get<ChatPublic[]>('/chat/', options),

  /**
   * Создать личный (PRIVATE, один собеседник) или групповой чат. Создатель — OWNER
   * @throws 400 — личный чат уже существует или нет собеседников; 404 — собеседник не найден
   */
  create: (data: ChatCreatePublic, options?: RequestOptions) =>
    http.post<ChatPublic>('/chat/create', { json: data, ...options }),

  /**
   * Информация о чате
   * @throws 403 — ты не участник; 404 — чат не найден
   */
  getById: (chatId: UUID, options?: RequestOptions) =>
    http.get<ChatPublic>(`/chat/${segment(chatId)}`, options),

  /**
   * Переименовать групповой чат (ADMIN и выше)
   * @throws 400 — личный чат; 403 — нет прав или ты не участник; 404 — чат не найден
   */
  update: (chatId: UUID, data: ChatUpdate, options?: RequestOptions) =>
    http.put<ChatPublic>(`/chat/${segment(chatId)}`, { json: data, ...options }),

  /**
   * Удалить чат целиком вместе с сообщениями и файлами (только OWNER)
   * @throws 403 — нет прав или ты не участник; 404 — чат не найден
   */
  remove: (chatId: UUID, options?: RequestOptions) =>
    http.delete<boolean>(`/chat/${segment(chatId)}`, options),
}
