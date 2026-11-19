import { useMemo, type ReactNode } from 'react'
import { isFullProfile, type UserProfile } from '@/shared/api'
import { UserAvatar } from '@/entities/user'
import { useRelation, type RelationKind } from '@/entities/friendship'
import { useMe } from '@/entities/session'
import { useFriendshipActions } from '@/features/friendship'
import { useBlockActions } from '@/features/block-user'
import { useOpenPrivateChat } from '@/features/chat-create'
import { Button, Dropdown, Icon, IconButton, type MenuEntry } from '@/shared/ui'
import { AVATAR_TONES, hashString, navigate } from '@/shared/lib'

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
    <div className="relative h-[168px] overflow-hidden" style={{ backgroundImage: `linear-gradient(135deg, ${a}8c 0%, ${b}59 45%, #1a1b26 100%)` }}>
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

function Actions({ user, relation, friendshipId }: { user: UserProfile; relation: Relation; friendshipId?: string }) {
  const fa = useFriendshipActions()
  const block = useBlockActions()
  const chat = useOpenPrivateChat()
  const write = (variant: 'primary' | 'secondary' = 'secondary') => (
    <Button variant={variant} icon="message-circle" loading={chat.busy} onClick={() => chat.open(user.id)}>Написать</Button>
  )
  const more = (extra: MenuEntry[] = []) => (
    <Dropdown
      items={[
        ...extra,
        ...(extra.length ? ['-' as const] : []),
        relation === 'blocked'
          ? { label: 'Разблокировать', icon: 'ban', onClick: () => block.unblock(user.id) }
          : { label: 'Заблокировать', icon: 'ban', danger: true, onClick: () => block.askBlock(user.id, user.display_name) },
      ]}
      trigger={(t) => <IconButton icon="ellipsis" variant="secondary" label="Ещё" onClick={t} />}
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
    </div>
  )
}

interface ProfileHeaderProps {
  user: UserProfile
  preview?: boolean
  /** Количество друзей (известно только для своего профиля) */
  friendsCount?: number
}

/** Шапка профиля (Figma: ProfileHeader + ProfileActions) */
export function ProfileHeader({ user, preview, friendsCount }: ProfileHeaderProps) {
  const me = useMe()
  const rel = useRelation(me.id, user.id)
  const full = isFullProfile(user)
  const relation: Relation = user.id === me.id ? (preview ? 'preview' : 'self') : !full ? 'restricted' : rel.kind
  const roleBadge = full && user.role >= 1
  return (
    <section className="relative overflow-hidden rounded-[20px] border border-line-subtle bg-bg-surface">
      <Banner seed={user.id} />
      <div className="absolute top-[104px] left-6 rounded-full bg-bg-surface p-[5px]">
        <UserAvatar user={user} size="xl" />
      </div>
      <div className="flex flex-wrap items-start gap-6 pt-4 pr-7 pb-6 pl-[164px] max-md:pt-16 max-md:pl-7">
        <div className="flex min-w-[240px] flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-h1 font-semibold break-all text-fg-default">{user.display_name}</h1>
            {roleBadge && (user.role === 2 ? (
              <span className="inline-flex h-[22px] items-center gap-1 rounded-md border border-accent-yellow/25 bg-accent-yellow/14 px-2 text-caption font-medium text-accent-yellow"><Icon name="crown" size={12} />Администратор</span>
            ) : (
              <span className="inline-flex h-[22px] items-center gap-1 rounded-md border border-accent-magenta/25 bg-accent-magenta/14 px-2 text-caption font-medium text-accent-magenta"><Icon name="shield" size={12} />Модератор</span>
            ))}
          </div>
          <span className="font-mono text-mono text-fg-muted">@{user.username}</span>
          {full && user.bio && <p className="max-w-[560px] text-body whitespace-pre-line text-fg-secondary">{user.bio}</p>}
          {friendsCount !== undefined && (
            <span className="flex items-center gap-1.5 text-caption text-fg-muted">
              <Icon name="users" size={14} className="text-fg-faint" />
              <b className="font-mono font-bold text-fg-default">{friendsCount}</b> друзей
            </span>
          )}
        </div>
        <Actions user={user} relation={relation} friendshipId={rel.friendshipId} />
      </div>
    </section>
  )
}
