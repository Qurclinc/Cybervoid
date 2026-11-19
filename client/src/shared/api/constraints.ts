/**
 * Ограничения бэкенда (Pydantic-схемы и core/config.py). Нужны для клиентской валидации форм,
 * чтобы не отправлять заведомо отклоняемые запросы. Меняются вместе с бэкендом
 */
export const LIMITS = {
  user: {
    username: { min: 3, max: 32, pattern: /^[A-Za-z0-9_.]+$/ },
    displayName: { min: 3, max: 64 },
    password: { min: 8, max: 128 },
    bio: { max: 1024 },
    searchQuery: { max: 64 },
  },
  chat: {
    title: { min: 1, max: 128 },
    users: { min: 1, max: 200 },
  },
  message: {
    payload: { max: 4096 },
    attachments: { max: 10 },
  },
  post: {
    title: { min: 1, max: 128 },
    content: { min: 1, max: 10000 },
  },
  comment: {
    content: { min: 1, max: 2048 },
  },
  file: {
    /** Аватар: только jpeg, png, gif, webp */
    avatarMaxBytes: 5 * 1024 * 1024,
    avatarTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    attachmentMaxBytes: 50 * 1024 * 1024,
  },
} as const

/** Размеры страниц, заданные на бэкенде (клиент их не передаёт) */
export const PAGE_SIZE = {
  /** /user/list, пагинация по номеру страницы */
  users: 10,
  /** /post/feed и /post/{user_id}, пагинация по offset */
  posts: 15,
  /** /post/comment/{post_id}, пагинация по offset */
  comments: 15,
  /** /message/{chat_id}, курсорная пагинация */
  messages: 50,
} as const
