import { http, type RequestOptions } from '../http'
import type { StatusMessage, UserLogin, UserPublic, UserRegister } from '../types'

/** Сессия: регистрация, вход и выход. Роутер бэкенда: api/v1/user/auth.py */
export const authApi = {
  /**
   * Регистрация. Не авторизует — после неё нужен login
   * @throws 400 — пароли не совпадают, email или username заняты; 422 — невалидные поля
   */
  register: (data: UserRegister, options?: RequestOptions) =>
    http.post<UserPublic>('/user/auth/register', { json: data, ...options }),

  /**
   * Вход по username или email. Сервер ставит HttpOnly-куку access_token (14 дней)
   * @throws 403 — неверный логин/пароль (неразличимы) или учётная запись отключена
   */
  login: (data: UserLogin, options?: RequestOptions) =>
    http.post<StatusMessage>('/user/auth/login', { json: data, ...options }),

  /**
   * Выход: сервер удаляет куку
   * @throws 401 — не авторизован
   */
  logout: (options?: RequestOptions) =>
    http.post<StatusMessage>('/user/auth/logout', options),
}
