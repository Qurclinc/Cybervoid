import { useState } from 'react'
import { chatsApi, ChatType, LIMITS, type UUID } from '@/shared/api'
import { otherId, useRelations } from '@/entities/friendship'
import { notifyChatsChanged } from '@/entities/chat'
import { useMe } from '@/entities/session'
import { UserAvatar, useUser } from '@/entities/user'
import { Avatar, Button, Checkbox, Icon, Input, Modal, RadioDot, Segmented, useToast } from '@/shared/ui'
import { cn, errorText, navigate } from '@/shared/lib'
import { useOpenPrivateChat } from './model'

function Chip({ id, onRemove }: { id: UUID; onRemove: () => void }) {
  const u = useUser(id)
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-blue/30 bg-accent-blue/14 py-[3px] pr-1.5 pl-[3px]">
      <UserAvatar user={u} size="xs" />
      <span className="text-label font-medium">{u?.display_name.split(' ')[0] ?? '…'}</span>
      <button type="button" onClick={onRemove} className="text-fg-muted hover:text-fg-default" aria-label="Убрать">
        <Icon name="x" size={14} />
      </button>
    </span>
  )
}

function PickRow({ id, checked, multi, filter, onToggle }: { id: UUID; checked: boolean; multi: boolean; filter: string; onToggle: () => void }) {
  const u = useUser(id)
  const f = filter.trim().toLowerCase()
  if (f && u && !u.display_name.toLowerCase().includes(f) && !u.username.toLowerCase().includes(f)) return null
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => e.key === 'Enter' && onToggle()}
      className={cn('flex cursor-pointer items-center gap-3 rounded-[10px] px-2.5 py-2', checked ? 'bg-accent-blue/8' : 'hover:bg-bg-highlight/60')}
    >
      <UserAvatar user={u} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-label font-medium">{u?.display_name ?? '…'}</span>
        <span className="truncate font-mono text-caption text-fg-faint">{u ? `@${u.username}` : ''}</span>
      </span>
      {multi ? <span onClick={(e) => e.stopPropagation()}><Checkbox checked={checked} onChange={onToggle} /></span> : <RadioDot selected={checked} />}
    </div>
  )
}

/** Создание чата: личный или групповой (Figma: Modal / NewChat) */
export function NewChatModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe()
  const toast = useToast()
  const rel = useRelations(me.id)
  const friends = rel.friends.map((f) => otherId(f, me.id))
  const privateChat = useOpenPrivateChat()
  const [type, setType] = useState<'private' | 'group'>('group')
  const [title, setTitle] = useState('')
  const [filter, setFilter] = useState('')
  const [picked, setPicked] = useState<UUID[]>([])
  const [busy, setBusy] = useState(false)
  const toggle = (id: UUID) => setPicked((p) => (type === 'private' ? [id] : p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const valid = type === 'private' ? picked.length === 1 : picked.length >= 1 && title.trim().length >= LIMITS.chat.title.min
  const close = () => {
    setPicked([])
    setTitle('')
    setFilter('')
    onClose()
  }
  const create = async () => {
    if (!valid) return
    if (type === 'private') {
      await privateChat.open(picked[0])
      return close()
    }
    setBusy(true)
    try {
      const chat = await chatsApi.create({ type: ChatType.GROUP, users: picked, title: title.trim() })
      close()
      notifyChatsChanged()
      navigate(`/chats/${chat.id}`)
    } catch (e) {
      toast('error', 'Не удалось создать чат', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      open={open}
      onClose={close}
      title="Новый чат"
      footer={
        <>
          <span className="flex-1 text-caption text-fg-muted">{type === 'group' ? 'Вы станете владельцем чата' : 'Личный чат с одним собеседником'}</span>
          <Button variant="ghost" onClick={close}>Отмена</Button>
          <Button icon="check" disabled={!valid} loading={busy || privateChat.busy} onClick={create}>Создать чат</Button>
        </>
      }
    >
      <Segmented block items={[{ value: 'private', label: 'Личный' }, { value: 'group', label: 'Групповой' }]} value={type} onChange={(v) => { setType(v); setPicked((p) => (v === 'private' ? p.slice(0, 1) : p)) }} />
      {type === 'group' && <Input label="Название группы" value={title} maxLength={LIMITS.chat.title.max} onChange={(e) => setTitle(e.target.value)} hint="До 128 символов. У личных чатов названия нет — показывается имя собеседника." />}
      <div className="flex flex-col gap-2.5">
        <div className="flex justify-between">
          <span className="text-label font-medium text-fg-secondary">{type === 'group' ? 'Участники' : 'Собеседник'}</span>
          <span className="font-mono text-caption text-accent-blue">выбрано {picked.length}</span>
        </div>
        {type === 'group' && picked.length > 0 && <div className="flex flex-wrap gap-1.5">{picked.map((id) => <Chip key={id} id={id} onRemove={() => toggle(id)} />)}</div>}
        <Input leftIcon="search" placeholder="Найти среди друзей…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div className="flex max-h-[280px] flex-col gap-0.5 overflow-y-auto">
          {friends.length ? (
            friends.map((id) => <PickRow key={id} id={id} multi={type === 'group'} checked={picked.includes(id)} filter={filter} onToggle={() => toggle(id)} />)
          ) : (
            <div className="flex items-center gap-3 rounded-xl bg-bg-deep px-3 py-3 text-caption text-fg-muted">
              <Avatar name="?" size="sm" />
              Сначала добавьте друзей — создавать чаты можно с ними.
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
