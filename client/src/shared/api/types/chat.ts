import type { UUID } from './common'
import type { ChatMemberRole, ChatType } from './enums'

export interface ChatPublic {
  id: UUID
  type: ChatType
  /** У личных чатов всегда null — имя берут у собеседника */
  title: string | null
}

export interface ChatCreatePublic {
  type: ChatType
  /** Собеседники (сам создатель добавляется автоматически). Для PRIVATE используется первый */
  users: UUID[]
  /** Только для GROUP, 1–128 символов */
  title?: string | null
}

export interface ChatUpdate {
  title?: string | null
}

/** Пара «чат — пользователь» */
export interface ChatMemberBase {
  chat_id: UUID
  user_id: UUID
}

export interface ChatMemberPublic extends ChatMemberBase {
  role: ChatMemberRole
}
