import type { ISODateTime, UUID } from './common'

export interface PostPublic {
  id: UUID
  author_id: UUID
  title: string
  content: string
  /** Лайкнул ли пост текущий пользователь */
  is_liked: boolean
  likes_count: number
  comments_count: number
  created_at: ISODateTime
  updated_at: ISODateTime | null
}

export interface PostCreatePublic {
  /** 1–128 символов */
  title: string
  /** 1–10000 символов */
  content: string
}

/** Частичное обновление. Поля нельзя обнулять — их просто не передают */
export interface PostUpdate {
  title?: string
  content?: string
}
