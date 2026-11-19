import type { ChatPublic } from '@/shared/api'
import { useMe } from '@/entities/session'
import { DELETED_NAME, useUser } from '@/entities/user'
import { isGroup, peerOf, useMembers } from './model'

/** Название и собеседник чата: группа — title, личный — профиль собеседника */
export function useChatTitle(chat: ChatPublic) {
  const me = useMe()
  const { members } = useMembers(chat.id)
  const peerId = peerOf(chat, members, me.id)
  const peer = useUser(peerId ?? null)
  if (isGroup(chat)) return { title: chat.title ?? 'Без названия', peerId: null, peer: null, members }
  const title = peerId === undefined || peer === undefined ? '…' : peer?.display_name ?? DELETED_NAME
  return { title, peerId, peer, members }
}
