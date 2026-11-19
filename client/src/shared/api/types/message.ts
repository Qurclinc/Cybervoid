import type { ISODateTime, UUID } from './common'

/** Метаданные загруженного файла: ответ /media/attachment, отправляются в сообщении как есть */
export interface AttachmentCreate {
  storage_key: string
  original_name: string
  /** Сервер сверяет с хранилищем. Небезопасные типы приходят как application/octet-stream */
  mime_type: string
  size_bytes: number
}

export interface AttachmentPublic extends AttachmentCreate {
  id: UUID
  /** Прямая ссылка на файл в S3 */
  url: string | null
}

export interface MessagePublic {
  id: UUID
  chat_id: UUID
  /** null — аккаунт отправителя удалён */
  sender_id: UUID | null
  payload: string
  created_at: ISODateTime
  edited_at: ISODateTime | null
  deleted_at: ISODateTime | null
  attachments: AttachmentPublic[]
}

export interface MessageCreatePublic {
  chat_id: UUID
  /** До 4096 символов. Пустым может быть только при наличии вложений */
  payload?: string
  /** До 10 вложений, загруженных этим же пользователем и ещё не прикреплённых */
  attachments?: AttachmentCreate[]
}

export interface MessageUpdate {
  /** 1–4096 символов */
  payload: string
}

/** Составной ключ сообщения (PK на бэкенде — id + created_at) */
export interface MessageAccess {
  message_id: UUID
  message_created_at: ISODateTime
}

/** Курсор пагинации истории: последнее (самое старое) загруженное сообщение */
export interface MessageCursor {
  cursor_id: UUID
  cursor_created_at: ISODateTime
}
