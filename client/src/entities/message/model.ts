import type { MessagePublic, UUID } from '@/shared/api'

/** История хранится от старых к новым. Вставка/замена с сохранением порядка */
export function upsertMessage(list: MessagePublic[], msg: MessagePublic): MessagePublic[] {
  const i = list.findIndex((m) => m.id === msg.id)
  if (i >= 0) {
    const copy = list.slice()
    copy[i] = msg
    return copy
  }
  const copy = [...list, msg]
  copy.sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id < b.id ? -1 : 1))
  return copy
}

export function removeMessage(list: MessagePublic[], id: UUID): MessagePublic[] {
  return list.filter((m) => m.id !== id)
}

/** Краткий текст для превью в списке чатов */
export function previewText(msg: MessagePublic): string {
  if (msg.deleted_at) return 'Сообщение удалено'
  if (msg.payload.trim()) return msg.payload.replace(/\s+/g, ' ')
  const n = msg.attachments.length
  if (!n) return ''
  const a = msg.attachments[0]
  if (a.mime_type.startsWith('image/')) return n > 1 ? `Фото (${n})` : 'Фото'
  return n > 1 ? `Файлы (${n})` : a.original_name
}
