import { http, segment, type RequestOptions } from '../http'
import type { FriendRequestsPublic, FriendshipPublic, UUID } from '../types'

/** Друзья и заявки. Роутер бэкенда: api/v1/user/friends.py */
export const friendsApi = {
  /** Принятые дружбы текущего пользователя (собеседник — тот из requester/addressee, кто не ты) */
  list: (options?: RequestOptions) =>
    http.get<FriendshipPublic[]>('/user/friends/', options),

  /** Входящие и исходящие заявки, ожидающие ответа */
  requests: (options?: RequestOptions) =>
    http.get<FriendRequestsPublic>('/user/friends/requests', options),

  /**
   * Отправить заявку. Если встречная заявка уже есть — она сразу принимается (вернётся ACCEPTED)
   * @throws 400 — себе, повторно, уже друзья или блокировка; 404 — пользователь не найден
   */
  sendRequest: (userId: UUID, options?: RequestOptions) =>
    http.post<FriendshipPublic>(`/user/friends/add/${segment(userId)}`, options),

  /**
   * Принять входящую заявку
   * @throws 400 — заявка не найдена, не тебе или уже обработана
   */
  acceptRequest: (friendshipId: UUID, options?: RequestOptions) =>
    http.post<FriendshipPublic>(`/user/friends/accept/${segment(friendshipId)}`, options),

  /**
   * Одна операция на три случая: удалить из друзей, отклонить входящую или отменить исходящую заявку
   * @throws 400 — запись не найдена или не твоя
   */
  remove: (friendshipId: UUID, options?: RequestOptions) =>
    http.post<boolean>(`/user/friends/remove/${segment(friendshipId)}`, options),
}
