import { useState } from 'react'
import { chatsApi, ChatType, isApiError, type UUID } from '@/shared/api'
import { getMembers, notifyChatsChanged } from '@/entities/chat'
import { useToast } from '@/shared/ui'
import { errorText, navigate } from '@/shared/lib'

/** Найти существующий личный чат с пользователем */
async function findPrivate(userId: UUID): Promise<UUID | null> {
  const chats = await chatsApi.list()
  for (const c of chats.filter((x) => x.type === ChatType.PRIVATE)) {
    const members = await getMembers(c.id)
    if (members.some((m) => m.user_id === userId)) return c.id
  }
  return null
}

/** «Написать»: открыть личный чат (создать, если его нет; 400 — уже есть) */
export function useOpenPrivateChat() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const open = async (userId: UUID) => {
    setBusy(true)
    try {
      const existing = await findPrivate(userId)
      if (existing) return navigate(`/chats/${existing}`)
      const chat = await chatsApi.create({ type: ChatType.PRIVATE, users: [userId] })
      notifyChatsChanged()
      navigate(`/chats/${chat.id}`)
    } catch (e) {
      if (isApiError(e, 400)) {
        const id = await findPrivate(userId).catch(() => null)
        if (id) return navigate(`/chats/${id}`)
      }
      toast('error', 'Не удалось открыть чат', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return { open, busy }
}
