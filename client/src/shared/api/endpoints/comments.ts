import { http, segment, type RequestOptions } from '../http'
import type { CommentCreatePublic, CommentPublic, CommentUpdate, UUID } from '../types'

/** Комментарии к постам. Роутер бэкенда: api/v1/post/comments.py */
export const commentsApi = {
  /**
   * Комментарии к посту, по 15 (PAGE_SIZE.comments)
   * @throws 400 — автор поста тебя заблокировал; 404 — пост не найден
   */
  list: (postId: UUID, offset = 0, options?: RequestOptions) =>
    http.get<CommentPublic[]>(`/post/comment/${segment(postId)}`, { query: { offset }, ...options }),

  /**
   * Оставить комментарий
   * @throws 400 — автор поста тебя заблокировал; 404 — пост не найден
   */
  create: (data: CommentCreatePublic, options?: RequestOptions) =>
    http.post<CommentPublic>('/post/comment/', { json: data, ...options }),

  /**
   * Изменить свой комментарий
   * @throws 403 — чужой комментарий; 404 — комментарий не найден
   */
  update: (commentId: UUID, data: CommentUpdate, options?: RequestOptions) =>
    http.put<CommentPublic>(`/post/comment/${segment(commentId)}`, { json: data, ...options }),

  /**
   * Удалить комментарий (автор или администратор)
   * @throws 403 — нет прав; 404 — комментарий не найден
   */
  remove: (commentId: UUID, options?: RequestOptions) =>
    http.delete<boolean>(`/post/comment/${segment(commentId)}`, options),
}
