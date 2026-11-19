import { useEffect, useState } from 'react'
import { ChatMemberRole, ChatType, membersApi, type ChatMemberPublic, type ChatPublic, type UUID } from '@/shared/api'

/** Кэш участников чатов (нужен для имени личного чата и панели участников) */
const cache = new Map<UUID, ChatMemberPublic[]>()
const pending = new Map<UUID, Promise<ChatMemberPublic[]>>()
const listeners = new Set<() => void>()

export function getMembers(chatId: UUID, force = false): Promise<ChatMemberPublic[]> {
  if (!force && cache.has(chatId)) return Promise.resolve(cache.get(chatId)!)
  let p = pending.get(chatId)
  if (!p || force) {
    p = membersApi
      .list(chatId)
      .then((m) => {
        cache.set(chatId, m)
        listeners.forEach((l) => l())
        return m
      })
      .finally(() => pending.delete(chatId))
    pending.set(chatId, p)
  }
  return p
}

export function setMembers(chatId: UUID, members: ChatMemberPublic[]) {
  cache.set(chatId, members)
  listeners.forEach((l) => l())
}

export function useMembers(chatId: UUID | null | undefined): { members: ChatMemberPublic[] | undefined; reload: () => void } {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])
  useEffect(() => {
    if (chatId && !cache.has(chatId)) getMembers(chatId).catch(() => {})
  }, [chatId])
  return { members: chatId ? cache.get(chatId) : undefined, reload: () => chatId && getMembers(chatId, true).catch(() => {}) }
}

/** id собеседника в личном чате */
export function peerOf(chat: ChatPublic, members: ChatMemberPublic[] | undefined, me: UUID): UUID | null | undefined {
  if (chat.type !== ChatType.PRIVATE) return null
  if (!members) return undefined
  return members.find((m) => m.user_id !== me)?.user_id ?? null
}

export const isGroup = (chat: Pick<ChatPublic, 'type'>) => chat.type === ChatType.GROUP

/**
 * Права в групповом чате (как в ChatService): действовать можно над младшими по роли,
 * выдавать роль ниже своей. Повышать до ADMIN может только OWNER.
 */
export const chatPerms = {
  canRename: (my: ChatMemberRole) => my >= ChatMemberRole.ADMIN,
  canAdd: (my: ChatMemberRole) => my >= ChatMemberRole.ADMIN,
  canKick: (my: ChatMemberRole, their: ChatMemberRole) => my >= ChatMemberRole.ADMIN && their < my,
  canPromote: (my: ChatMemberRole, their: ChatMemberRole) => my === ChatMemberRole.OWNER && their === ChatMemberRole.USER,
  canDemote: (my: ChatMemberRole, their: ChatMemberRole) => my === ChatMemberRole.OWNER && their === ChatMemberRole.ADMIN,
  canDelete: (my: ChatMemberRole) => my === ChatMemberRole.OWNER,
  canDeleteOthersMessages: (my: ChatMemberRole) => my >= ChatMemberRole.ADMIN,
}
