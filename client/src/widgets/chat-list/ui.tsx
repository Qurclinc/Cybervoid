import { useEffect, useMemo, useState } from 'react'
import { chatsApi, messagesApi, type ChatPublic, type UUID } from '@/shared/api'
import { ChatListItem, chatActivity, isGroup, onChatsChanged, useChatActivity, useChatTitle } from '@/entities/chat'
import { previewText } from '@/entities/message'
import { useMe, useRealtimeEvent } from '@/entities/session'
import { UserAvatar, useUser } from '@/entities/user'
import { NewChatModal } from '@/features/chat-create'
import { Avatar, IconButton, Input, Segmented, Skeleton } from '@/shared/ui'
import { formatShort, navigate, useAsync } from '@/shared/lib'

/** Чтобы показать превью, один раз подтягиваем последнюю страницу истории каждого чата */
const requested = new Set<UUID>()

function Row({ chat, active, filter }: { chat: ChatPublic; active: boolean; filter: string }) {
  const me = useMe()
  const activity = useChatActivity()
  const { title, peer, members } = useChatTitle(chat)
  const last = activity.last[chat.id]
  const sender = useUser(isGroup(chat) && last && last.sender_id !== me.id ? last.sender_id : null)

  useEffect(() => {
    if (requested.has(chat.id)) return
    requested.add(chat.id)
    messagesApi.history(chat.id).then((list) => list[0] && chatActivity.setLast(list[0])).catch(() => {})
  }, [chat.id])

  if (filter && !title.toLowerCase().includes(filter.toLowerCase())) return null
  let preview = isGroup(chat) ? `Групповой чат${members ? ` · ${members.length} участн.` : ''}` : 'Личный чат'
  if (last) {
    const text = previewText(last)
    preview = last.sender_id === me.id ? `Вы: ${text}` : isGroup(chat) && sender ? `${sender.display_name.split(' ')[0]}: ${text}` : text
  }
  const avatar = isGroup(chat) ? <Avatar square name={title} seed={chat.id} size="md" /> : <UserAvatar user={peer} size="md" />
  return <ChatListItem avatar={avatar} title={title} preview={preview} time={last ? formatShort(last.created_at) : undefined} unread={activity.unread[chat.id]} active={active} onClick={() => navigate(`/chats/${chat.id}`)} />
}

/** Колонка со списком чатов (Figma: ChatListPanel) */
export function ChatList({ activeId }: { activeId: UUID | null }) {
  const activity = useChatActivity()
  const { data: chats, loading, reload } = useAsync((signal) => chatsApi.list({ signal }), [])
  const [filter, setFilter] = useState('')
  const [kind, setKind] = useState<'all' | 'private' | 'group'>('all')
  const [creating, setCreating] = useState(false)

  // создан / удалён / переименован / нас добавили или исключили (WS и локальные действия)
  useEffect(() => onChatsChanged(reload), [reload])
  // на случай пропущенного события: сообщение в неизвестный чат
  useRealtimeEvent('NEW_MESSAGE', (m) => {
    if (chats && !chats.some((c) => c.id === m.chat_id)) reload()
  })
  // активный чат удалён/покинут — перечитать список
  useEffect(() => {
    if (activeId && chats && !chats.some((c) => c.id === activeId)) reload()
  }, [activeId, chats, reload])

  const sorted = useMemo(() => {
    const list = (chats ?? []).filter((c) => kind === 'all' || (kind === 'group') === isGroup(c))
    return list.sort((a, b) => (activity.last[b.id]?.created_at ?? '').localeCompare(activity.last[a.id]?.created_at ?? ''))
  }, [chats, kind, activity.last])

  return (
    <div className="flex h-screen w-[340px] shrink-0 flex-col gap-3 border-r border-line-subtle bg-bg-base px-3 pt-5 pb-3">
      <div className="flex items-center justify-between pr-1 pl-2">
        <h2 className="text-h2 font-semibold">Сообщения</h2>
        <IconButton icon="plus" variant="primary" size="sm" label="Новый чат" onClick={() => setCreating(true)} />
      </div>
      <div className="px-1"><Input leftIcon="search" placeholder="Поиск по чатам…" value={filter} onChange={(e) => setFilter(e.target.value)} /></div>
      <div className="px-1">
        <Segmented block items={[{ value: 'all', label: 'Все' }, { value: 'private', label: 'Личные' }, { value: 'group', label: 'Группы' }]} value={kind} onChange={setKind} />
      </div>
      <div className="-mr-1 flex flex-1 flex-col gap-0.5 overflow-y-auto pr-1">
        {loading && !chats &&
          [0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex flex-1 flex-col gap-2"><Skeleton className="h-3 w-32" /><Skeleton className="h-2.5 w-48" /></div>
            </div>
          ))}
        {!!chats && !sorted.length && <p className="px-3 py-6 text-center text-body text-fg-muted">Чатов пока нет</p>}
        {sorted.map((c) => <Row key={c.id} chat={c} active={c.id === activeId} filter={filter.trim()} />)}
      </div>
      <NewChatModal open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}
