import { useState } from 'react'
import { friendsApi, FriendshipStatus, type UUID } from '@/shared/api'
import { loadRelations } from '@/entities/friendship'
import { useMe } from '@/entities/session'
import { useToast } from '@/shared/ui'
import { errorText } from '@/shared/lib'

/**
 * Действия дружбы: добавить (если есть встречная заявка — сервер сразу примет), принять,
 * удалить / отклонить / отменить (одна операция remove). После каждого — перезагрузка отношений
 */
export function useFriendshipActions() {
  const me = useMe()
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const run = async (key: string, fn: () => Promise<unknown>, ok?: [string, string?]) => {
    setBusy(key)
    try {
      await fn()
      await loadRelations(me.id)
      if (ok) toast('success', ok[0], ok[1])
    } catch (e) {
      toast('error', 'Не получилось', errorText(e))
    } finally {
      setBusy(null)
    }
  }
  return {
    busy,
    add: (userId: UUID) =>
      run(`add:${userId}`, async () => {
        const f = await friendsApi.sendRequest(userId)
        if (f.status === FriendshipStatus.ACCEPTED) toast('success', 'Теперь вы друзья')
        else toast('info', 'Заявка отправлена', 'Вы увидите, когда её примут')
      }),
    accept: (friendshipId: UUID) => run(`accept:${friendshipId}`, () => friendsApi.acceptRequest(friendshipId), ['Заявка принята', 'Теперь вы друзья']),
    decline: (friendshipId: UUID) => run(`remove:${friendshipId}`, () => friendsApi.remove(friendshipId)),
    cancel: (friendshipId: UUID) => run(`remove:${friendshipId}`, () => friendsApi.remove(friendshipId), ['Заявка отменена']),
    unfriend: (friendshipId: UUID) => run(`remove:${friendshipId}`, () => friendsApi.remove(friendshipId), ['Удалено из друзей']),
  }
}
