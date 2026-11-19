import { http, segment, type RequestOptions } from '../http'
import type { UUID } from '../types'

/** Лайки. Роутер бэкенда: api/v1/post/likes.py */
export const likesApi = {
  /**
   * Тумблер лайка. Возвращает новое состояние: true — поставлен, false — убран.
   * Счётчик likes_count сервер обновляет сам, на клиенте достаточно ±1
   * @throws 400 — автор тебя заблокировал; 404 — пост не найден
   */
  toggle: (postId: UUID, options?: RequestOptions) =>
    http.post<boolean>(`/post/like/${segment(postId)}`, options),
}
