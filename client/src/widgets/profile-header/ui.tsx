import { useMemo, useState, type ReactNode } from 'react'
import { isFullProfile, Role, usersApi, type UserProfile } from '@/shared/api'
import { primeUser, UserAvatar } from '@/entities/user'
import { useRelation, type RelationKind } from '@/entities/friendship'
import { useMe } from '@/entities/session'
import { useFriendshipActions } from '@/features/friendship'
import { useBlockActions } from '@/features/block-user'
import { useOpenPrivateChat } from '@/features/chat-create'
import { Button, ConfirmDialog, Dropdown, Icon, IconButton, useToast, type MenuEntry } from '@/shared/ui'
import { AVATAR_TONES, errorText, formatRelative, hashString, navigate } from '@/shared/lib'

/** Баннер профиля: генерируется из id (Figma: Banner) — градиент тона, кольцо-«пустота», пиксели, сканлайны */
function Banner({ seed }: { seed: string }) {
  const [a, b] = AVATAR_TONES[hashString(seed) % AVATAR_TONES.length]
  const pixels = useMemo(() => {
    const h = hashString(seed + 'px')
    return [0, 1, 2, 3, 4, 5].map((i) => ({
      x: 55 + ((h >> (i * 3)) % 40),
      y: 15 + ((h >> (i * 2 + 1)) % 65),
      s: [10, 6, 4, 6, 4, 8][i],
      c: i % 2 ? '#bb9af7' : '#7dcfff',
      o: [0.7, 0.45, 0.6, 0.25, 0.2, 0.35][i],
    }))
  }, [seed])
  return (
    <div className="relative h-[168px] overflow-hidden rounded-t-[19px]" style={{ backgroundImage: `linear-gradient(135deg, ${a}8c 0%, ${b}59 45%, #1a1b26 100%)` }}>
      <svg className="absolute -top-[120px] right-[-60px] size-[420px]" viewBox="0 0 100 100" aria-hidden>
        <path d="M89.6 65.2 A42 42 0 1 1 89.6 34.8 L82.4 37.6 A34.4 34.4 0 1 0 82.4 62.4 Z" fill="#c0caf5" fillOpacity="0.07" />
      </svg>
      {pixels.map((p, i) => (
        <span key={i} className="absolute rounded-[2px]" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, background: p.c, opacity: p.o }} />
      ))}
      <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgb(0_0_0/0.08)_0_1px,transparent_1px_12px)]" />
    </div>
  )
}

type Relation = RelationKind | 'self' | 'preview' | 'restricted'

function Actions({
  user,
  relation,
  friendshipId,
  onUserUpdated,
}: {
  user: UserProfile
  relation: Relation
  friendshipId?: string
  onUserUpdated?: (u: UserProfile) => void
}) {
  const me = useMe()
  const toast = useToast()
  const fa = useFriendshipActions()
  const block = useBlockActions()
  const chat = useOpenPrivateChat()
  const [confirmBan, setConfirmBan] = useState(false)
  const [adminBusy, setAdminBusy] = useState(false)

  const full = isFullProfile(user)
  const canMessage = !full ? false : user.can_message !== false
  const canBan = full && user.id !== me.id && me.role >= Role.ADMIN && user.role < me.role
  const canChangeRole = full && user.id !== me.id && me.role === Role.OWNER && user.role < Role.OWNER
  const isBanned = full && user.is_active === false

  const toggleBan = async () => {
    setAdminBusy(true)
    try {
      const updated = await usersApi.toggleBan(user.id)
      primeUser(updated)
      onUserUpdated?.(updated)
      toast('success', isBanned ? 'Пользователь разбанен' : 'Пользователь забанен')
    } catch (e) {
      toast('error', 'Не удалось изменить статус аккаунта', errorText(e))
    } finally {
      setAdminBusy(false)
    }
  }

  const setRole = async (nextRole: Role) => {
    setAdminBusy(true)
    try {
      const updated = await usersApi.changeRole(user.id, nextRole)
      primeUser(updated)
      onUserUpdated?.(updated)
      toast('success', nextRole === Role.ADMIN ? 'Пользователь повышен до администратора' : 'Права администратора сняты')
    } catch (e) {
      toast('error', 'Не удалось изменить роль', errorText(e))
    } finally {
      setAdminBusy(false)
    }
  }

  const write = (variant: 'primary' | 'secondary' = 'secondary') =>
    canMessage ? (
      <Button variant={variant} icon="message-circle" loading={chat.busy} onClick={() => chat.open(user.id)}>Написать</Button>
    ) : (
      <Button variant="secondary" icon="message-circle-off" disabled title="Пользователь ограничил входящие сообщения">Написать</Button>
    )

  const adminItems: MenuEntry[] = []
  if (canChangeRole || canBan) {
    adminItems.push('-', { title: '// модерация' })
    if (canChangeRole && full) {
      adminItems.push(
        user.role === Role.ADMIN
          ? { label: 'Разжаловать админа', icon: 'chevrons-down', onClick: () => setRole(Role.USER) }
          : { label: 'Повысить до админа', icon: 'chevrons-up', onClick: () => setRole(Role.ADMIN) },
      )
    }
    if (canBan) {
      adminItems.push(
        isBanned
          ? { label: 'Разбанить аккаунт', icon: 'circle-check', onClick: () => toggleBan() }
          : { label: 'Забанить аккаунт', icon: 'ban', danger: true, onClick: () => setConfirmBan(true) },
      )
    }
  }

  const more = (extra: MenuEntry[] = []) => (
    <Dropdown
      items={[
        ...extra,
        ...(extra.length ? ['-' as const] : []),
        relation === 'blocked'
          ? { label: 'Разблокировать', icon: 'ban', onClick: () => block.unblock(user.id) }
          : { label: 'Заблокировать', icon: 'ban', danger: true, onClick: () => block.askBlock(user.id, user.display_name) },
        ...adminItems,
      ]}
      trigger={(t) => <IconButton icon="ellipsis" variant="secondary" label="Ещё" disabled={adminBusy} onClick={t} />}
    />
  )
  let content: ReactNode
  switch (relation) {
    case 'self':
      content = (
        <>
          <Button variant="secondary" icon="pencil" onClick={() => navigate('/settings/profile')}>Редактировать профиль</Button>
          <Button variant="ghost" icon="eye" onClick={() => navigate(`/users/${user.id}?preview=1`)}>Как видят другие</Button>
        </>
      )
      break
    case 'preview':
      content = (
        <>
          <Button icon="user-plus" disabled>Добавить в друзья</Button>
          <Button variant="secondary" icon="message-circle" disabled>Написать</Button>
        </>
      )
      break
    case 'none':
      content = (
        <>
          <Button icon="user-plus" loading={!!fa.busy} onClick={() => fa.add(user.id)}>Добавить в друзья</Button>
          {write()}
          {more()}
        </>
      )
      break
    case 'outgoing':
      content = (
        <>
          <Dropdown
            align="left"
            items={[{ label: 'Отменить заявку', icon: 'x', onClick: () => friendshipId && fa.cancel(friendshipId) }]}
            trigger={(t) => <Button variant="secondary" icon="check" onClick={t}>Заявка отправлена</Button>}
          />
          {write()}
          {more()}
        </>
      )
      break
    case 'incoming':
      content = (
        <>
          <Button icon="user-check" loading={!!fa.busy} onClick={() => friendshipId && fa.accept(friendshipId)}>Принять заявку</Button>
          <Button variant="secondary" icon="x" onClick={() => friendshipId && fa.decline(friendshipId)}>Отклонить</Button>
          {more()}
        </>
      )
      break
    case 'friend':
      content = (
        <>
          <Dropdown
            align="left"
            items={[{ label: 'Удалить из друзей', icon: 'user-minus', danger: true, onClick: () => friendshipId && fa.unfriend(friendshipId) }]}
            trigger={(t) => <Button variant="secondary" icon="user-check" onClick={t}>В друзьях</Button>}
          />
          {write('primary')}
          {more()}
        </>
      )
      break
    case 'blocked':
      content = (
        <>
          <Button variant="danger" icon="ban" onClick={() => block.unblock(user.id)}>Разблокировать</Button>
          {more()}
        </>
      )
      break
    case 'restricted':
      content = (
        <>
          <Button variant="secondary" icon="message-circle-off" disabled>Написать</Button>
          {more()}
        </>
      )
  }
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      {content}
      {block.dialog}
      <ConfirmDialog
        open={confirmBan}
        onClose={() => setConfirmBan(false)}
        icon="ban"
        title={`Забанить ${user.display_name}?`}
        text="Учётная запись пользователя будет отключена (is_active = false), он не сможет входить в приложение и пользоваться API до разбана."
        confirmLabel="Забанить"
        onConfirm={toggleBan}
      />
    </div>
  )
}

interface ProfileHeaderProps {
  user: UserProfile
  preview?: boolean
  /** Количество друзей (известно только для своего профиля) */
  friendsCount?: number
  /** Обновление данных профиля после действий администратора (бан, смена роли) */
  onUserUpdated?: (u: UserProfile) => void
}

/** Шапка профиля (Figma: ProfileHeader + ProfileActions) */
export function ProfileHeader({ user, preview, friendsCount, onUserUpdated }: ProfileHeaderProps) {
  const me = useMe()
  const rel = useRelation(me.id, user.id)
  const full = isFullProfile(user)
  const relation: Relation = user.id === me.id ? (preview ? 'preview' : 'self') : !full ? 'restricted' : rel.kind
  const roleBadge = full && user.role >= 1
  const isBanned = full && user.is_active === false
  const statusLabel = (() => {
    if (!full || user.id === me.id) return null
    if (user.is_online === true) return { text: 'в сети', tone: 'text-accent-green' }
    if (user.is_online === false && user.last_seen_at) return { text: `был(а) ${formatRelative(user.last_seen_at)}`, tone: 'text-fg-faint' }
    if (user.is_online === null) return { text: 'статус скрыт', tone: 'text-fg-faint' }
    return null
  })()
  return (
    <section className="relative rounded-[20px] border border-line-subtle bg-bg-surface">
      <Banner seed={user.id} />
      <div className="absolute top-[104px] left-6 rounded-full bg-bg-surface p-[5px]">
        <UserAvatar user={user} size="xl" online={full ? !!user.is_online : undefined} />
      </div>
      <div className="flex flex-wrap items-start gap-6 pt-4 pr-7 pb-6 pl-[164px] max-md:pt-16 max-md:pl-7">
        <div className="flex min-w-[240px] flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-h1 font-semibold break-all text-fg-default">{user.display_name}</h1>
            {roleBadge && (user.role === 2 ? (
              <span className="inline-flex h-[22px] items-center gap-1 rounded-md border border-accent-yellow/25 bg-accent-yellow/14 px-2 text-caption font-medium text-accent-yellow"><Icon name="crown" size={12} />Владелец</span>
            ) : (
              <span className="inline-flex h-[22px] items-center gap-1 rounded-md border border-accent-magenta/25 bg-accent-magenta/14 px-2 text-caption font-medium text-accent-magenta"><Icon name="shield" size={12} />Администратор</span>
            ))}
            {isBanned && (
              <span className="inline-flex h-[22px] items-center gap-1 rounded-md border border-accent-red/30 bg-accent-red/14 px-2 text-caption font-medium text-accent-red"><Icon name="ban" size={12} />Забанен</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-mono text-fg-muted">
            <span>@{user.username}</span>
            {statusLabel && (
              <>
                <span className="text-fg-faint">·</span>
                <span className={`text-caption ${statusLabel.tone}`}>{statusLabel.text}</span>
              </>
            )}
          </div>
          {full && user.bio && <p className="max-w-[560px] text-body whitespace-pre-line text-fg-secondary">{user.bio}</p>}
          {friendsCount !== undefined && (
            <span className="flex items-center gap-1.5 text-caption text-fg-muted">
              <Icon name="users" size={14} className="text-fg-faint" />
              <b className="font-mono font-bold text-fg-default">{friendsCount}</b> друзей
            </span>
          )}
        </div>
        <Actions user={user} relation={relation} friendshipId={rel.friendshipId} onUserUpdated={onUserUpdated} />
      </div>
    </section>
  )
}
