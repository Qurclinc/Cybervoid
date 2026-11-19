import { http, segment, type RequestOptions } from '../http'
import type {
  UUID,
  UserProfile,
  UserPublic,
  UserPublicShort,
  UserUpdate,
  UsersListParams,
} from '../types'

/** Профили пользователей. Роутер бэкенда: api/v1/user/users.py */
export const usersApi = {
  /** Поиск и список пользователей, по 10 на страницу (PAGE_SIZE.users) */
  list: (params: UsersListParams = {}, options?: RequestOptions) =>
    http.get<UserPublicShort[]>('/user/list', { query: { ...params }, ...options }),

  /**
   * Текущий пользователь. Удобно для проверки сессии при старте приложения
   * @throws 401 — не авторизован
   */
  me: (options?: RequestOptions) =>
    http.get<UserPublic>('/user/me', options),

  /**
   * Частичное обновление своего профиля и настроек приватности
   * @throws 400 — email или username заняты; 422 — невалидные поля
   */
  updateMe: (data: UserUpdate, options?: RequestOptions) =>
    http.put<UserPublic>('/user/me', { json: data, ...options }),

  /**
   * Удаление своего аккаунта. Сообщения остаются в чатах без автора, кука удаляется
   */
  deleteMe: (options?: RequestOptions) =>
    http.delete<boolean>('/user/me', options),

  /**
   * Загрузка аватара (jpeg, png, gif, webp, до 5 МБ). Старый удаляется сервером
   * @throws 413 — слишком большой файл; 415 — не изображение
   */
  uploadAvatar: (file: File, options?: RequestOptions) => {
    const form = new FormData()
    form.append('file', file)
    return http.put<UserPublic>('/user/avatar', { form, ...options })
  },

  /**
   * Профиль по ID. Если пользователь заблокировал тебя — краткий (см. isFullProfile)
   * @throws 404 — пользователь не найден
   */
  getById: (userId: UUID, options?: RequestOptions) =>
    http.get<UserProfile>(`/user/${segment(userId)}`, options),
}
