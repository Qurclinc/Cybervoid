import { http, segment, type RequestOptions } from '../http'
import type { PostCreatePublic, PostPublic, PostUpdate, UUID } from '../types'

/** Публикации. Роутер бэкенда: api/v1/post/posts.py */
export const postsApi = {
  /**
   * Лента: посты друзей, новые сверху, по 15 (PAGE_SIZE.posts)
   * @param offset Сколько постов уже загружено
   */
  feed: (offset = 0, options?: RequestOptions) =>
    http.get<PostPublic[]>('/post/feed', { query: { offset }, ...options }),

  /**
   * Посты пользователя, новые сверху, по 15
   * @throws 400 — пользователь тебя заблокировал; 404 — пользователь не найден
   */
  byUser: (userId: UUID, offset = 0, options?: RequestOptions) =>
    http.get<PostPublic[]>(`/post/${segment(userId)}`, { query: { offset }, ...options }),

  /** Опубликовать пост от своего имени */
  create: (data: PostCreatePublic, options?: RequestOptions) =>
    http.post<PostPublic>('/post/', { json: data, ...options }),

  /**
   * Изменить свой пост
   * @throws 403 — чужой пост; 404 — пост не найден
   */
  update: (postId: UUID, data: PostUpdate, options?: RequestOptions) =>
    http.put<PostPublic>(`/post/${segment(postId)}`, { json: data, ...options }),

  /**
   * Удалить пост (автор или администратор)
   * @throws 403 — нет прав; 404 — пост не найден
   */
  remove: (postId: UUID, options?: RequestOptions) =>
    http.delete<boolean>(`/post/${segment(postId)}`, options),
}
