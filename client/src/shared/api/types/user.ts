import type { UUID } from './common'
import type { MessagePrivacy, Role, StatusPrivacy } from './enums'

/** Краткий профиль: списки, поиск, профиль заблокировавшего тебя пользователя */
export interface UserPublicShort {
  id: UUID
  username: string
  display_name: string
  /** Прямая ссылка на аватар в S3 или null */
  avatar_url: string | null
}

/** Полный публичный профиль */
export interface UserPublic extends UserPublicShort {
  bio: string | null
  role: Role
  /** Активна ли учётная запись (false — забанен администратором) */
  is_active?: boolean
  /** Может ли текущий пользователь писать этому пользователю (с учётом privacy_messages) */
  can_message?: boolean
  /** Статус «в сети» (null — скрыт настройками privacy_status) */
  is_online?: boolean | null
  /** Время последней активности (null — скрыто или ещё не заходил) */
  last_seen_at?: string | null
  /** Возвращается для собственного профиля (/user/me) */
  privacy_messages?: MessagePrivacy | null
  /** Возвращается для собственного профиля (/user/me) */
  privacy_status?: StatusPrivacy | null
}

/** Профиль по ID: полный или краткий (если пользователь заблокировал запрашивающего) */
export type UserProfile = UserPublic | UserPublicShort

/** Отличает полный профиль от краткого */
export function isFullProfile(user: UserProfile): user is UserPublic {
  return 'role' in user
}

export interface UserRegister {
  email: string
  username: string
  password: string
  password2: string
  display_name: string
}

export interface UserLogin {
  /** Username или email */
  login: string
  password: string
}

/** Частичное обновление профиля. Поля, кроме bio, нельзя обнулять — их просто не передают */
export interface UserUpdate {
  email?: string
  username?: string
  display_name?: string
  bio?: string | null
  privacy_messages?: MessagePrivacy
  privacy_status?: StatusPrivacy
}

export interface UsersListParams {
  /** Поиск по username и display_name (до 64 символов) */
  search_query?: string
  /** Номер страницы с нуля, по 10 пользователей */
  page?: number
}
