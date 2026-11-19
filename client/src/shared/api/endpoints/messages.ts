import { http, segment, type RequestOptions } from '../http'
import type {
  MessageAccess,
  MessageCreatePublic,
  MessageCursor,
  MessagePublic,
  MessageUpdate,
  UUID,
} from '../types'

/**
 * Сообщения. Роутер бэкенда: api/v1/messages.py
 * Каждая успешная отправка, правка и удаление дублируется событием в WebSocket (см. realtime) всем
 * участникам чата, включая автора — локальное состояние удобно обновлять именно по событиям
 */
export const messagesApi = {
  /**
   * История чата, от новых к старым, по 50 (PAGE_SIZE.messages).
   * Следующая страница — с курсором от последнего (самого старого) сообщения: toCursor(messages.at(-1))
   * @throws 403 — ты не участник; 404 — чат не найден
   */
  history: (chatId: UUID, cursor?: MessageCursor, options?: RequestOptions) =>
    http.get<MessagePublic[]>(`/message/${segment(chatId)}`, { query: { ...cursor }, ...options }),

  /**
   * Отправить сообщение. Вложения сначала загружаются через mediaApi.uploadAttachment
   * @throws 400 — отправитель заблокирован (личный чат) или некорректное вложение;
   *         403 — ты не участник; 404 — чат не найден; 422 — пустое сообщение
   */
  send: (data: MessageCreatePublic, options?: RequestOptions) =>
    http.post<MessagePublic>('/message/', { json: data, ...options }),

  /**
   * Изменить текст своего сообщения
   * @throws 403 — чужое сообщение или ты уже не в чате; 404 — сообщение не найдено
   */
  edit: (access: MessageAccess, data: MessageUpdate, options?: RequestOptions) =>
    http.put<MessagePublic>('/message/', { query: { ...access }, json: data, ...options }),

  /**
   * Удалить сообщение вместе с вложениями (автор, ADMIN чата или администратор системы)
   * @throws 403 — нет прав; 404 — сообщение не найдено
   */
  remove: (access: MessageAccess, options?: RequestOptions) =>
    http.delete<boolean>('/message/', { query: { ...access }, ...options }),
}

/** Ключ сообщения для edit/remove */
export function toMessageAccess(message: Pick<MessagePublic, 'id' | 'created_at'>): MessageAccess {
  return { message_id: message.id, message_created_at: message.created_at }
}

/** Курсор для подгрузки более старых сообщений */
export function toCursor(message: Pick<MessagePublic, 'id' | 'created_at'>): MessageCursor {
  return { cursor_id: message.id, cursor_created_at: message.created_at }
}
