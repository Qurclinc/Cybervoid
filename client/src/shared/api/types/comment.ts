import type { ISODateTime, UUID } from './common'

export interface CommentPublic {
  id: UUID
  post_id: UUID
  /** null — аккаунт автора удалён */
  user_id: UUID | null
  content: string
  created_at: ISODateTime
}

export interface CommentCreatePublic {
  post_id: UUID
  /** 1–2048 символов */
  content: string
}

export interface CommentUpdate {
  /** 1–2048 символов */
  content: string
}
