import { useState } from 'react'
import { blocksApi, type UUID } from '@/shared/api'
import { loadRelations } from '@/entities/friendship'
import { useMe } from '@/entities/session'
import { invalidateUser } from '@/entities/user'
import { ConfirmDialog, useToast } from '@/shared/ui'
import { errorText } from '@/shared/lib'

/** Блокировка / разблокировка. Блокировка — через подтверждение */
export function useBlockActions() {
  const me = useMe()
  const toast = useToast()
  const [target, setTarget] = useState<{ id: UUID; name: string } | null>(null)
  const unblock = async (id: UUID) => {
    try {
      await blocksApi.unblock(id)
      invalidateUser(id)
      await loadRelations(me.id)
      toast('success', 'Пользователь разблокирован')
    } catch (e) {
      toast('error', 'Не получилось', errorText(e))
    }
  }
  const dialog = (
    <ConfirmDialog
      open={!!target}
      onClose={() => setTarget(null)}
      icon="ban"
      title={`Заблокировать ${target?.name ?? ''}?`}
      text="Пользователь не сможет писать вам и увидит только ваше имя и @username. Дружба и заявки будут удалены."
      confirmLabel="Заблокировать"
      onConfirm={async () => {
        if (!target) return
        try {
          await blocksApi.block(target.id)
          await loadRelations(me.id)
          toast('success', 'Пользователь заблокирован')
        } catch (e) {
          toast('error', 'Не получилось', errorText(e))
        }
      }}
    />
  )
  return { askBlock: (id: UUID, name: string) => setTarget({ id, name }), unblock, dialog }
}
