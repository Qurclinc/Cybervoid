import { http, segment, type RequestOptions } from '../http'
import type { BlockPublic, UUID } from '../types'

/** Чёрный список. Роутер бэкенда: api/v1/user/block.py */
export const blocksApi = {
  /** Свой чёрный список */
  list: (options?: RequestOptions) =>
    http.get<BlockPublic[]>('/user/block/', options),

  /**
   * Заблокировать. Дружба и заявки между пользователями удаляются
   * @throws 400 — себя или уже заблокирован; 404 — пользователь не найден
   */
  block: (userId: UUID, options?: RequestOptions) =>
    http.post<BlockPublic>(`/user/block/${segment(userId)}`, options),

  /**
   * Разблокировать
   * @throws 404 — пользователь не был заблокирован
   */
  unblock: (userId: UUID, options?: RequestOptions) =>
    http.delete<boolean>(`/user/block/${segment(userId)}`, options),
}
