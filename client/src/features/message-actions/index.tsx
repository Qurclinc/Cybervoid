import { messagesApi, toMessageAccess, type MessagePublic } from '@/shared/api'
import { Dropdown, IconButton, useToast } from '@/shared/ui'
import { errorText } from '@/shared/lib'

/** Сохранить правку текста */
export function useEditMessage() {
  return (message: MessagePublic, payload: string) => messagesApi.edit(toMessageAccess(message), { payload })
}

/** Меню сообщения: своё — изменить/удалить, чужое — удалить (ADMIN чата или модератор) */
export function MessageMenu({ message, own, canDelete, onEdit, onDeleted }: { message: MessagePublic; own: boolean; canDelete: boolean; onEdit: () => void; onDeleted: () => void }) {
  const toast = useToast()
  if (!own && !canDelete) return null
  const remove = async () => {
    try {
      await messagesApi.remove(toMessageAccess(message))
      onDeleted()
    } catch (e) {
      toast('error', 'Не удалось удалить', errorText(e))
    }
  }
  return (
    <Dropdown
      align={own ? 'right' : 'left'}
      items={[
        { label: 'Изменить', icon: 'pencil', onClick: onEdit, hidden: !own || !message.payload },
        { label: 'Скопировать текст', icon: 'file-text', onClick: () => navigator.clipboard?.writeText(message.payload), hidden: !message.payload },
        { label: 'Удалить', icon: 'trash-2', danger: true, onClick: remove },
      ]}
      trigger={(t) => <IconButton icon="ellipsis-vertical" size="sm" label="Действия" onClick={t} />}
    />
  )
}
