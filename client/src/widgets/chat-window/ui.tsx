import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { chatsApi, ChatMemberRole, isApiError, isFullProfile, messagesApi, PAGE_SIZE, toCursor, type ChatMemberPublic, type ChatPublic, type MessagePublic, type UUID } from '@/shared/api'
import { RoleBadge, chatActivity, chatPerms, isGroup, notifyChatsChanged, useChatTitle, useMembers } from '@/entities/chat'
import { DateSeparator, MessageBubble, removeMessage, upsertMessage } from '@/entities/message'
import { isStaff, useMe, useRealtimeEvent } from '@/entities/session'
import { DELETED_NAME, isUserResolved, UserAvatar, useUser } from '@/entities/user'
import { AddMemberModal, useChatManage } from '@/features/chat-manage'
import { Composer, ComposerBlocked } from '@/features/message-compose'
import { MessageMenu, useEditMessage } from '@/features/message-actions'
import { useBlockActions } from '@/features/block-user'
import { Avatar, Button, ConfirmDialog, Dropdown, EmptyState, IconButton, Input, Overline, Spinner, useToast, type MenuEntry } from '@/shared/ui'
import { AVATAR_TONES, errorText, formatDay, formatRelative, hashString, isSameDay, navigate, plural, useAsync } from '@/shared/lib'

const senderColor = (id: string) => AVATAR_TONES[hashString(id) % AVATAR_TONES.length][0]

function Sender({ id }: { id: UUID | null }) {
  const u = useUser(id)
  return <UserAvatar user={u} size="sm" />
}

/** Строка сообщения в группе: имя отправителя у первого в серии, аватар у последнего */
function Row({ m, prev, next, group, myRole, onEdit, onDeleted }: { m: MessagePublic; prev?: MessagePublic; next?: MessagePublic; group: boolean; myRole: ChatMemberRole; onEdit: (m: MessagePublic) => void; onDeleted: (id: UUID) => void }) {
  const me = useMe()
  const own = m.sender_id === me.id
  const sender = useUser(group && !own ? m.sender_id : null)
  const first = !prev || prev.sender_id !== m.sender_id || !isSameDay(prev.created_at, m.created_at)
  const last = !next || next.sender_id !== m.sender_id || !isSameDay(next.created_at, m.created_at)
  const menu = <MessageMenu message={m} own={own} canDelete={chatPerms.canDeleteOthersMessages(myRole) || isStaff(me)} onEdit={() => onEdit(m)} onDeleted={() => onDeleted(m.id)} />
  const bubble = (
    <MessageBubble
      message={m}
      own={own}
      sender={group && !own && first ? { name: sender?.display_name ?? (m.sender_id ? '…' : DELETED_NAME), color: m.sender_id ? senderColor(m.sender_id) : '#737aa2' } : undefined}
      menu={menu}
    />
  )
  if (own) return <div className="flex justify-end">{bubble}</div>
  if (!group) return <div className="flex">{bubble}</div>
  return (
    <div className="flex items-end gap-2">
      {last ? <Sender id={m.sender_id} /> : <span className="w-8 shrink-0" />}
      {bubble}
    </div>
  )
}

function MemberRow({ member, myRole, chat, onKick }: { member: ChatMemberPublic; myRole: ChatMemberRole; chat: ChatPublic; onKick: (m: ChatMemberPublic, name: string) => void }) {
  const me = useMe()
  const u = useUser(member.user_id)
  const manage = useChatManage(chat)
  const isMe = member.user_id === me.id
  const items: MenuEntry[] = [
    { title: `// ${u?.display_name ?? ''}` },
    { label: 'Открыть профиль', icon: 'user', onClick: () => navigate(`/users/${member.user_id}`) },
    '-',
    { label: 'Повысить до админа', icon: 'chevrons-up', onClick: () => manage.promote(member.user_id), hidden: !chatPerms.canPromote(myRole, member.role) },
    { label: 'Понизить до участника', icon: 'chevrons-down', onClick: () => manage.demote(member.user_id), hidden: !chatPerms.canDemote(myRole, member.role) },
    { label: 'Исключить из чата', icon: 'user-x', danger: true, onClick: () => onKick(member, u?.display_name ?? ''), hidden: !chatPerms.canKick(myRole, member.role) },
  ]
  return (
    <div className="group/mr flex items-center gap-2.5 rounded-[10px] py-2 pr-2 pl-2.5 hover:bg-bg-highlight">
      <UserAvatar user={u} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-label font-medium text-fg-default">{u?.display_name ?? '…'}</span>
        <span className="truncate font-mono text-caption text-fg-faint">{u ? `@${u.username}` : ''}{isMe && ' · вы'}</span>
      </div>
      <RoleBadge role={member.role} />
      {!isMe && <Dropdown items={items} trigger={(t) => <IconButton icon="ellipsis" size="sm" label="Действия с участником" onClick={t} className="opacity-50 group-hover/mr:opacity-100" />} />}
    </div>
  )
}

/** Панель «Информация» группового чата (Figma: ChatInfoPanel) */
function InfoPanel({ chat, myRole, onClose, onChatChange }: { chat: ChatPublic; myRole: ChatMemberRole; onClose: () => void; onChatChange: (c: ChatPublic) => void }) {
  const { members } = useMembers(chat.id)
  const manage = useChatManage(chat, onChatChange)
  const [renaming, setRenaming] = useState(false)
  const [title, setTitle] = useState(chat.title ?? '')
  const [adding, setAdding] = useState(false)
  const [kick, setKick] = useState<{ m: ChatMemberPublic; name: string } | null>(null)
  const [confirm, setConfirm] = useState<'leave' | 'delete' | null>(null)
  const sorted = [...(members ?? [])].sort((a, b) => b.role - a.role)
  const roleText = myRole === ChatMemberRole.OWNER ? 'вы — владелец' : myRole === ChatMemberRole.ADMIN ? 'вы — админ' : 'вы — участник'
  return (
    <aside className="flex h-screen w-[320px] shrink-0 flex-col gap-4 overflow-y-auto border-l border-line-subtle bg-bg-deep px-4 py-5">
      <div className="flex items-center justify-between">
        <h3 className="text-h3 font-semibold">Информация</h3>
        <IconButton icon="x" size="sm" label="Закрыть" onClick={onClose} />
      </div>
      <div className="flex flex-col items-center gap-2.5 pt-2 pb-1">
        <Avatar square name={chat.title ?? '?'} seed={chat.id} size="xl" className="size-24!" />
        {renaming ? (
          <form className="flex w-full gap-2" onSubmit={async (e) => { e.preventDefault(); if (await manage.rename(title.trim())) setRenaming(false) }}>
            <Input autoFocus value={title} maxLength={128} onChange={(e) => setTitle(e.target.value)} containerClassName="flex-1" />
            <IconButton icon="check" variant="primary" label="Сохранить" type="submit" disabled={!title.trim()} />
          </form>
        ) : (
          <div className="flex items-center gap-1.5">
            <h2 className="text-center text-h2 font-semibold break-all">{chat.title}</h2>
            {chatPerms.canRename(myRole) && <IconButton icon="pencil" size="sm" label="Переименовать" onClick={() => setRenaming(true)} />}
          </div>
        )}
        <span className="font-mono text-caption text-fg-faint">групповой чат · {members?.length ?? '…'} {plural(members?.length ?? 0, ['участник', 'участника', 'участников'])}</span>
      </div>
      {chatPerms.canAdd(myRole) && <Button variant="secondary" icon="user-plus" block onClick={() => setAdding(true)}>Добавить участника</Button>}
      <div className="flex items-center justify-between">
        <Overline>// участники · {members?.length ?? 0}</Overline>
        <span className="font-mono text-caption text-accent-yellow">{roleText}</span>
      </div>
      <div className="flex flex-col gap-0.5">
        {!members && <Spinner size="sm" className="mx-auto" />}
        {sorted.map((m) => <MemberRow key={m.user_id} member={m} myRole={myRole} chat={chat} onKick={(mm, name) => setKick({ m: mm, name })} />)}
      </div>
      <div className="flex-1" />
      <div className="flex flex-col gap-1.5 border-t border-line-subtle pt-3">
        <Button variant="ghost" icon="door-open" block onClick={() => setConfirm('leave')}>Покинуть чат</Button>
        {myRole === ChatMemberRole.OWNER && <p className="text-center text-caption text-fg-faint">Права владельца перейдут другому участнику</p>}
        {chatPerms.canDelete(myRole) && <Button variant="danger" icon="trash-2" block onClick={() => setConfirm('delete')}>Удалить чат</Button>}
      </div>
      <AddMemberModal chat={chat} open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog open={!!kick} onClose={() => setKick(null)} icon="user-x" title={`Исключить ${kick?.name ?? ''}?`} text={`${kick?.name ?? 'Участник'} больше не увидит новые сообщения в «${chat.title}». Его можно будет добавить снова.`} confirmLabel="Исключить" onConfirm={async () => { if (kick) await manage.kick(kick.m.user_id) }} />
      <ConfirmDialog open={confirm === 'leave'} onClose={() => setConfirm(null)} icon="door-open" title="Покинуть чат?" text="Вы перестанете получать сообщения. Вернуться можно, только если вас добавят снова." confirmLabel="Покинуть" onConfirm={manage.leave} />
      <ConfirmDialog open={confirm === 'delete'} onClose={() => setConfirm(null)} icon="trash-2" title="Удалить чат?" text="Чат, все сообщения и файлы будут удалены для всех участников." confirmLabel="Удалить" onConfirm={manage.remove} />
    </aside>
  )
}

/** Открытый чат: шапка, история с подгрузкой, realtime, поле ввода, панель участников (Figma: Conversation) */
export function ChatWindow({ chatId }: { chatId: UUID }) {
  const me = useMe()
  const toast = useToast()
  const edit = useEditMessage()
  const block = useBlockActions()
  const { data: chatData, error, setData: setChat } = useAsync((signal) => chatsApi.getById(chatId, { signal }), [chatId])
  const [messages, setMessages] = useState<MessagePublic[]>([])
  const [loading, setLoading] = useState(true)
  const [older, setOlder] = useState<'idle' | 'loading' | 'done'>('idle')
  const [editing, setEditing] = useState<MessagePublic | null>(null)
  const [forbidden, setForbidden] = useState(false)
  const [infoOpen, setInfoOpen] = useState(true)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const stickBottom = useRef(true)
  const prevHeight = useRef<number | null>(null)

  // история
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setMessages([])
    setOlder('idle')
    setEditing(null)
    setForbidden(false)
    stickBottom.current = true
    messagesApi
      .history(chatId, undefined, { signal: controller.signal })
      .then((list) => {
        setMessages([...list].reverse())
        if (list.length < PAGE_SIZE.messages) setOlder('done')
        if (list[0]) chatActivity.setLast(list[0])
      })
      .catch(() => {})
      .finally(() => !controller.signal.aborted && setLoading(false))
    chatActivity.setActive(chatId)
    return () => {
      controller.abort()
      chatActivity.setActive(null)
    }
  }, [chatId])

  const loadOlder = async () => {
    if (older !== 'idle' || !messages.length) return
    setOlder('loading')
    prevHeight.current = scroller.current?.scrollHeight ?? null
    try {
      const list = await messagesApi.history(chatId, toCursor(messages[0]))
      setMessages((prev) => [...[...list].reverse().filter((m) => !prev.some((p) => p.id === m.id)), ...prev])
      setOlder(list.length < PAGE_SIZE.messages ? 'done' : 'idle')
    } catch {
      setOlder('idle')
    }
  }

  // realtime
  useRealtimeEvent('CHAT_UPDATED', ({ chat }) => chat.id === chatId && setChat(chat))
  useRealtimeEvent('NEW_MESSAGE', (m) => m.chat_id === chatId && setMessages((prev) => upsertMessage(prev, m)))
  useRealtimeEvent('EDIT_MESSAGE', (m) => m.chat_id === chatId && setMessages((prev) => upsertMessage(prev, m)))
  useRealtimeEvent('DELETE_MESSAGE', (d) => d.chat_id === chatId && setMessages((prev) => removeMessage(prev, d.message_id)))

  // прокрутка: к низу при новых сообщениях, сохранение позиции при подгрузке старых
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    if (prevHeight.current !== null) {
      el.scrollTop += el.scrollHeight - prevHeight.current
      prevHeight.current = null
    } else if (stickBottom.current) el.scrollTop = el.scrollHeight
  }, [messages, loading])

  const onScroll = () => {
    const el = scroller.current
    if (!el) return
    stickBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
    if (el.scrollTop < 120) loadOlder()
  }

  const chat = chatData
  const { title, peerId, peer, members } = useChatTitle(chat ?? { id: chatId, type: 0, title: null })
  const myRole = members?.find((m) => m.user_id === me.id)?.role ?? ChatMemberRole.USER
  const group = !!chat && isGroup(chat)
  const peerResolved = !!peerId && isUserResolved(peerId)
  const peerFull = !!peer && isFullProfile(peer)
  const restricted = !group && peerResolved && !!peer && (!peerFull || peer.can_message === false)

  const peerPresence = (() => {
    if (!peer) return 'личный чат'
    if (!peerResolved || !peerFull) return `@${peer.username}`
    if (peer.is_online === true) return `@${peer.username} · в сети`
    if (peer.is_online === false && peer.last_seen_at) return `@${peer.username} · был(а) ${formatRelative(peer.last_seen_at)}`
    if (peer.is_online === null) return `@${peer.username} · статус скрыт`
    return `@${peer.username}`
  })()

  if (error)
    return (
      <div className="flex flex-1 items-center justify-center p-10">
        <EmptyState icon="circle-alert" tone="red" title={isApiError(error, 404) ? 'Чат не найден' : 'Нет доступа к чату'} text={errorText(error)} action={<Button size="sm" icon="arrow-left" onClick={() => navigate('/chats')}>К списку чатов</Button>} />
      </div>
    )

  const removeChat = async () => {
    try {
      await chatsApi.remove(chatId)
      chatActivity.forget(chatId)
      notifyChatsChanged()
      navigate('/chats', { replace: true })
    } catch (e) {
      toast('error', 'Не удалось удалить чат', errorText(e))
    }
  }

  return (
    <div className="flex h-screen min-w-0 flex-1">
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[68px] shrink-0 items-center gap-3 border-b border-line-subtle bg-bg-base pr-4 pl-5">
          {group ? <Avatar square name={title} seed={chatId} size="md" /> : <UserAvatar user={peer} size="md" online={peerFull ? !!peer.is_online : undefined} />}
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-body font-medium text-fg-default">{title}</span>
            <span className="truncate font-mono text-caption text-fg-faint">
              {group ? `${members?.length ?? '…'} ${plural(members?.length ?? 0, ['участник', 'участника', 'участников'])}` : peerPresence}
            </span>
          </div>
          {group ? (
            <IconButton icon="users" variant={infoOpen ? 'active' : 'ghost'} label="Участники" onClick={() => setInfoOpen((v) => !v)} />
          ) : (
            <>
              {peer && <IconButton icon="user" label="Профиль" onClick={() => navigate(`/users/${peer.id}`)} />}
              <Dropdown
                items={[
                  ...(peer ? [{ label: 'Открыть профиль', icon: 'user' as const, onClick: () => navigate(`/users/${peer.id}`) }, { label: 'Заблокировать', icon: 'ban' as const, danger: true, onClick: () => block.askBlock(peer.id, peer.display_name) }, '-' as const] : []),
                  { label: 'Удалить чат', icon: 'trash-2', danger: true, onClick: () => setConfirmDelete(true) },
                ]}
                trigger={(t) => <IconButton icon="ellipsis-vertical" label="Ещё" onClick={t} />}
              />
            </>
          )}
        </header>
        <div ref={scroller} onScroll={onScroll} className="flex flex-1 flex-col gap-1.5 overflow-y-auto px-6 py-4">
          <div className="flex-1" />
          {older === 'loading' && (
            <div className="flex justify-center pb-2">
              <span className="flex items-center gap-2 rounded-full bg-bg-surface px-3 py-1.5 text-caption text-fg-muted"><Spinner size="sm" /> Загружаем историю…</span>
            </div>
          )}
          {loading && <div className="flex justify-center py-10"><Spinner /></div>}
          {!loading && !messages.length && <EmptyState bare icon="message-circle" tone="blue" title="Сообщений пока нет" text="Начните разговор — напишите первым." />}
          {messages.map((m, i) => {
            const prev = messages[i - 1]
            return (
              <Fragment key={m.id}>
                {(!prev || !isSameDay(prev.created_at, m.created_at)) && <DateSeparator label={formatDay(m.created_at)} />}
                <Row m={m} prev={prev} next={messages[i + 1]} group={group} myRole={myRole} onEdit={setEditing} onDeleted={(id) => setMessages((p) => removeMessage(p, id))} />
              </Fragment>
            )
          })}
        </div>
        {forbidden || restricted ? (
          <ComposerBlocked onDelete={!group ? () => setConfirmDelete(true) : undefined} />
        ) : (
          <Composer
            chatId={chatId}
            editing={editing}
            onEditCancel={() => setEditing(null)}
            onEditSubmit={async (text) => {
              if (!editing) return
              const m = await edit(editing, text)
              setMessages((p) => upsertMessage(p, m))
              setEditing(null)
            }}
            onSent={(m) => {
              stickBottom.current = true
              setMessages((p) => upsertMessage(p, m))
              chatActivity.onMessage(m, me.id)
            }}
            onForbidden={() => setForbidden(true)}
          />
        )}
      </section>
      {group && chat && infoOpen && <InfoPanel chat={chat} myRole={myRole} onClose={() => setInfoOpen(false)} onChatChange={(c) => setChat(c)} />}
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} icon="trash-2" title="Удалить чат?" text="Чат и вся переписка будут удалены у обоих собеседников." confirmLabel="Удалить" onConfirm={removeChat} />
      {block.dialog}
    </div>
  )
}
