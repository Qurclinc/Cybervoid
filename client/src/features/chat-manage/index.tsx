import { useState } from 'react'
import { chatsApi, ChatMemberRole, membersApi, type ChatPublic, type UUID } from '@/shared/api'
import { chatActivity, getMembers, notifyChatsChanged, useMembers } from '@/entities/chat'
import { otherId, useRelations } from '@/entities/friendship'
import { useMe } from '@/entities/session'
import { UserAvatar, useUser, useUserSearch } from '@/entities/user'
import { Badge, Button, Input, Modal, Notice, Spinner, useToast } from '@/shared/ui'
import { errorText, navigate } from '@/shared/lib'

/** Действия над чатом и участниками. После изменений участники перечитываются */
export function useChatManage(chat: ChatPublic, onChatChange?: (c: ChatPublic) => void) {
  const toast = useToast()
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn()
      await getMembers(chat.id, true)
      if (ok) toast('success', ok)
      return true
    } catch (e) {
      toast('error', 'Не получилось', errorText(e))
      return false
    }
  }
  const member = (user_id: UUID) => ({ chat_id: chat.id, user_id })
  return {
    rename: async (title: string) => {
      try {
        const c = await chatsApi.update(chat.id, { title })
        onChatChange?.(c)
        notifyChatsChanged()
        toast('success', 'Чат переименован')
        return true
      } catch (e) {
        toast('error', 'Не удалось переименовать', errorText(e))
        return false
      }
    },
    add: (userId: UUID) => run(() => membersApi.add(member(userId)), 'Участник добавлен'),
    promote: (userId: UUID) => run(() => membersApi.changeRole(member(userId), ChatMemberRole.ADMIN), 'Теперь администратор'),
    demote: (userId: UUID) => run(() => membersApi.changeRole(member(userId), ChatMemberRole.USER), 'Права администратора сняты'),
    kick: (userId: UUID) => run(() => membersApi.remove(member(userId)), 'Участник исключён'),
    leave: async () => {
      try {
        await membersApi.leave(chat.id)
        chatActivity.forget(chat.id)
        notifyChatsChanged()
        navigate('/chats', { replace: true })
      } catch (e) {
        toast('error', 'Не удалось выйти', errorText(e))
      }
    },
    remove: async () => {
      try {
        await chatsApi.remove(chat.id)
        chatActivity.forget(chat.id)
        notifyChatsChanged()
        navigate('/chats', { replace: true })
        toast('success', 'Чат удалён')
      } catch (e) {
        toast('error', 'Не удалось удалить', errorText(e))
      }
    },
  }
}

function Candidate({ id, inChat, onAdd }: { id: UUID; inChat: boolean; onAdd: () => Promise<unknown> }) {
  const u = useUser(id)
  const [busy, setBusy] = useState(false)
  return (
    <div className="flex items-center gap-3 rounded-[10px] px-2.5 py-2 hover:bg-bg-highlight/50">
      <UserAvatar user={u} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-label font-medium">{u?.display_name ?? '…'}</span>
        <span className="truncate font-mono text-caption text-fg-faint">{u ? `@${u.username}` : ''}</span>
      </span>
      {inChat ? (
        <Badge>Уже в чате</Badge>
      ) : (
        <Button size="sm" icon="plus" loading={busy} onClick={async () => { setBusy(true); await onAdd(); setBusy(false) }}>Добавить</Button>
      )}
    </div>
  )
}

/** Добавить участника: друзья или поиск по всем (Figma: Modal / AddMember) */
export function AddMemberModal({ chat, open, onClose }: { chat: ChatPublic; open: boolean; onClose: () => void }) {
  const me = useMe()
  const rel = useRelations(me.id)
  const { members } = useMembers(chat.id)
  const manage = useChatManage(chat)
  const [q, setQ] = useState('')
  const search = useUserSearch(q)
  const ids = q.trim() ? search.items.map((u) => u.id).filter((id) => id !== me.id) : rel.friends.map((f) => otherId(f, me.id))
  const inChat = new Set(members?.map((m) => m.user_id))
  return (
    <Modal open={open} onClose={onClose} title="Добавить участника" width={440}>
      <Input leftIcon="search" autoFocus placeholder="Имя или @username" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex max-h-[320px] flex-col gap-0.5 overflow-y-auto">
        {q.trim() && search.loading && <div className="flex justify-center py-3"><Spinner size="sm" /></div>}
        {ids.map((id) => <Candidate key={id} id={id} inChat={inChat.has(id)} onAdd={() => manage.add(id)} />)}
        {!ids.length && !search.loading && <p className="px-2 py-3 text-body text-fg-muted">{q.trim() ? 'Никого не нашли' : 'Друзей пока нет — найдите людей через поиск.'}</p>}
      </div>
      <Notice icon="shield">Добавлять участников могут админы и владелец. Новые участники получают роль «Участник».</Notice>
    </Modal>
  )
}
