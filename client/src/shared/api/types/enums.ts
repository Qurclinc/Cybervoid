/**
 * Перечисления бэкенда (core/enums). В tsconfig включён erasableSyntaxOnly, поэтому вместо `enum` —
 * const-объект и одноимённый тип-объединение значений: `ChatType.GROUP` и `type ChatType = 0 | 1`.
 * Роли — числа, и их можно сравнивать: USER < ADMIN < OWNER.
 */

export const ChatType = {
  PRIVATE: 0,
  GROUP: 1,
} as const
export type ChatType = (typeof ChatType)[keyof typeof ChatType]

/** Роль участника в чате */
export const ChatMemberRole = {
  USER: 0,
  ADMIN: 1,
  OWNER: 2,
} as const
export type ChatMemberRole = (typeof ChatMemberRole)[keyof typeof ChatMemberRole]

/** Роль пользователя в системе */
export const Role = {
  USER: 0,
  ADMIN: 1,
  OWNER: 2,
} as const
export type Role = (typeof Role)[keyof typeof Role]

export const FriendshipStatus = {
  PENDING: 0,
  ACCEPTED: 1,
} as const
export type FriendshipStatus = (typeof FriendshipStatus)[keyof typeof FriendshipStatus]

/** Кто может писать пользователю (на бэкенде пока не применяется) */
export const MessagePrivacy = {
  EVERYONE: 0,
  FRIENDS: 1,
  NOBODY: 2,
} as const
export type MessagePrivacy = (typeof MessagePrivacy)[keyof typeof MessagePrivacy]

/** Кто видит статус пользователя (на бэкенде пока не применяется) */
export const StatusPrivacy = {
  EVERYONE: 0,
  FRIENDS: 1,
  NOBODY: 2,
} as const
export type StatusPrivacy = (typeof StatusPrivacy)[keyof typeof StatusPrivacy]
