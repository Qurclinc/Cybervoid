import { http, segment, type RequestOptions } from '../http'
import type { ChatMemberBase, ChatMemberPublic, ChatMemberRole, UUID } from '../types'

/**
 * Участники групповых чатов (личные чаты менять нельзя — 400). Роутер бэкенда: api/v1/chat/member.py
 * Правило ролей: действовать можно только над младшими по роли и выдавать роль ниже своей
 */
export const membersApi = {
  /**
   * Участники чата с ролями
   * @throws 403 — ты не участник; 404 — чат не найден
   */
  list: (chatId: UUID, options?: RequestOptions) =>
    http.get<ChatMemberPublic[]>(`/chat/member/${segment(chatId)}`, options),

  /**
   * Добавить пользователя в чат с ролью USER (ADMIN и выше)
   * @throws 400 — уже в чате или личный чат; 403 — нет прав; 404 — чат или пользователь не найден
   */
  add: (member: ChatMemberBase, options?: RequestOptions) =>
    http.post<ChatMemberPublic>('/chat/member/', { json: member, ...options }),

  /**
   * Изменить роль участника
   * @throws 400 — личный чат; 403 — нет прав или участник не в чате; 404 — чат не найден
   */
  changeRole: (member: ChatMemberBase, role: ChatMemberRole, options?: RequestOptions) =>
    http.put<ChatMemberPublic>('/chat/member/', {
      json: { chat_member: member, role_update: { role } },
      ...options,
    }),

  /**
   * Исключить участника (ADMIN и выше; себя — нельзя, для этого leave)
   * @throws 400 — себя или личный чат; 403 — нет прав или участник не в чате
   */
  remove: (member: ChatMemberBase, options?: RequestOptions) =>
    http.delete<boolean>('/chat/member/', { json: member, ...options }),

  /**
   * Покинуть групповой чат. Последний владелец передаёт владение админу (или случайному участнику),
   * последний участник удаляет чат
   * @throws 400 — личный чат; 403 — ты не участник; 404 — чат не найден
   */
  leave: (chatId: UUID, options?: RequestOptions) =>
    http.post<boolean>(`/chat/member/${segment(chatId)}`, options),
}
