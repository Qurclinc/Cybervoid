import { useState } from 'react'
import type { FriendshipPublic, UUID } from '@/shared/api'
import { useMe } from '@/entities/session'
import { otherId, relationOf, useRelations, type RelationKind } from '@/entities/friendship'
import { UserCard, useUser } from '@/entities/user'
import { useFriendshipActions } from '@/features/friendship'
import { useBlockActions } from '@/features/block-user'
import { useOpenPrivateChat } from '@/features/chat-create'
import { useUserSearch } from '@/features/user-search'
import { Button, Card, Dropdown, EmptyState, IconButton, Input, PageHeader, Spinner, Tabs } from '@/shared/ui'
import { isFullProfile } from '@/shared/api'
import { navigate, useLocation } from '@/shared/lib'

type Tab = 'friends' | 'requests' | 'search'

function bioOf(u: ReturnType<typeof useUser>) {
  return u && isFullProfile(u) && u.bio ? u.bio.split('\n')[0] : undefined
}

/** Действия в строке по отношению (Figma: UserRow relation=none|outgoing|incoming|friend|blocked) */
function RowActions({ userId, kind, friendshipId, name }: { userId: UUID; kind: RelationKind; friendshipId?: UUID; name: string }) {
  const fa = useFriendshipActions()
  const chat = useOpenPrivateChat()
  const block = useBlockActions()
  const busy = !!fa.busy
  switch (kind) {
    case 'none':
      return <Button size="sm" icon="user-plus" loading={busy} onClick={() => fa.add(userId)}>Добавить</Button>
    case 'outgoing':
      return (
        <>
          <Button size="sm" variant="secondary" icon="check" disabled>Заявка отправлена</Button>
          <IconButton icon="x" size="sm" label="Отменить заявку" onClick={() => friendshipId && fa.cancel(friendshipId)} />
        </>
      )
    case 'incoming':
      return (
        <>
          <Button size="sm" icon="user-check" loading={busy} onClick={() => friendshipId && fa.accept(friendshipId)}>Принять</Button>
          <Button size="sm" variant="secondary" onClick={() => friendshipId && fa.decline(friendshipId)}>Отклонить</Button>
        </>
      )
    case 'friend':
      return (
        <>
          <Button size="sm" variant="secondary" icon="message-circle" loading={chat.busy} onClick={() => chat.open(userId)}>Написать</Button>
          <Dropdown
            items={[
              { label: 'Открыть профиль', icon: 'user', onClick: () => navigate(`/users/${userId}`) },
              { label: 'Написать', icon: 'message-circle', onClick: () => chat.open(userId) },
              '-',
              { label: 'Удалить из друзей', icon: 'user-minus', danger: true, onClick: () => friendshipId && fa.unfriend(friendshipId) },
              { label: 'Заблокировать', icon: 'ban', danger: true, onClick: () => block.askBlock(userId, name) },
            ]}
            trigger={(t) => <IconButton icon="ellipsis" size="sm" label="Ещё" onClick={t} />}
          />
          {block.dialog}
        </>
      )
    case 'blocked':
      return <Button size="sm" variant="secondary" icon="ban" onClick={() => block.unblock(userId)}>Разблокировать</Button>
  }
}

function PersonRow({ userId, meta }: { userId: UUID; meta?: string }) {
  const me = useMe()
  const user = useUser(userId)
  const rel = relationOf(useRelations(me.id), userId)
  return <UserCard user={user} meta={meta ?? bioOf(user)} actions={userId === me.id ? <span className="font-mono text-caption text-fg-faint">это вы</span> : <RowActions userId={userId} kind={rel.kind} friendshipId={rel.friendshipId} name={user?.display_name ?? ''} />} />
}

function FriendsTab({ ids }: { ids: UUID[] }) {
  const [filter, setFilter] = useState('')
  return (
    <div className="flex flex-col gap-4">
      <Input leftIcon="search" placeholder="Фильтр по имени или @username" value={filter} onChange={(e) => setFilter(e.target.value)} />
      {ids.length === 0 ? (
        <EmptyState icon="users" title="Друзей пока нет" text="Отправьте заявку — она появится во вкладке «Заявки»." action={<Button size="sm" icon="search" onClick={() => navigate('/friends?tab=search')}>Найти людей</Button>} />
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 max-lg:grid-cols-1">
          {ids.map((id) => <FilteredRow key={id} id={id} filter={filter} />)}
        </div>
      )}
    </div>
  )
}

function FilteredRow({ id, filter }: { id: UUID; filter: string }) {
  const u = useUser(id)
  const f = filter.trim().toLowerCase().replace(/^@/, '')
  if (f && u && !u.display_name.toLowerCase().includes(f) && !u.username.toLowerCase().includes(f)) return null
  return <PersonRow userId={id} />
}

function RequestsTab({ incoming, outgoing }: { incoming: FriendshipPublic[]; outgoing: FriendshipPublic[] }) {
  const head = (title: string, n: number, sub: string) => (
    <div className="flex flex-col gap-0.5 pb-1">
      <h3 className="text-h3 font-semibold">
        {title} <span className="ml-1 font-mono font-bold text-accent-blue">{n}</span>
      </h3>
      <span className="text-caption text-fg-muted">{sub}</span>
    </div>
  )
  return (
    <div className="grid grid-cols-2 items-start gap-6 max-lg:grid-cols-1">
      <div className="flex flex-col gap-3">
        {head('Входящие', incoming.length, 'Вас хотят добавить в друзья')}
        {incoming.length ? incoming.map((f) => <PersonRow key={f.id} userId={f.requester_id} />) : <p className="text-body text-fg-muted">Новых заявок нет.</p>}
      </div>
      <div className="flex flex-col gap-3">
        {head('Отправленные', outgoing.length, 'Ожидают ответа — можно отменить')}
        {outgoing.map((f) => <PersonRow key={f.id} userId={f.addressee_id} />)}
        <EmptyState
          icon="user-plus"
          title="Хотите больше друзей?"
          text="Найдите людей по имени или @username и отправьте заявку."
          className="border-dashed py-7"
          action={<Button size="sm" variant="secondary" icon="search" onClick={() => navigate('/friends?tab=search')}>Перейти к поиску</Button>}
        />
      </div>
    </div>
  )
}

function SearchTab({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial)
  const s = useUserSearch(q)
  return (
    <div className="flex items-start gap-6">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <Input
          autoFocus
          leftIcon="search"
          placeholder="Имя или @username"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          right={q && <IconButton icon="x" size="sm" label="Очистить" onClick={() => setQ('')} />}
        />
        <div className="flex items-center justify-between px-0.5 py-1">
          <span className="text-body text-fg-muted">
            {s.query ? (
              <>Найдено <b className="font-mono text-fg-default">{s.items.length}{s.hasMore ? '+' : ''}</b> по запросу «{s.query}»</>
            ) : (
              'Все пользователи'
            )}
          </span>
          {s.loading && <Spinner size="sm" />}
        </div>
        {s.error && <p className="text-caption text-accent-red">{s.error}</p>}
        {!s.loading && !s.items.length && <EmptyState icon="search" title="Никого не нашли" text="Проверьте написание или поищите по @username." />}
        {s.items.map((u) => <PersonRow key={u.id} userId={u.id} />)}
        {s.hasMore && (
          <div className="flex justify-center py-2">
            <Button variant="ghost" icon="chevron-down" loading={s.loading} onClick={s.loadMore}>Показать ещё</Button>
          </div>
        )}
      </div>
      <Card title="// подсказки" className="w-[300px] shrink-0 max-lg:hidden">
        <p className="text-body text-fg-secondary">Ищите по имени или по <span className="font-mono text-accent-cyan">@username</span>.</p>
        <p className="text-body text-fg-secondary">Если вам уже отправили заявку, кнопка <b className="font-semibold">«Добавить»</b> сразу примет её.</p>
        <p className="text-body text-fg-secondary">Заблокированных вами пользователей можно разблокировать здесь же.</p>
      </Card>
    </div>
  )
}

/** Друзья, заявки и поиск людей (Figma: 03 · Друзья) */
export function FriendsPage() {
  const me = useMe()
  const { search } = useLocation()
  const tab = (search.get('tab') as Tab) || 'friends'
  const rel = useRelations(me.id)
  const ids = rel.friends.map((f) => otherId(f, me.id))
  const setTab = (t: Tab) => navigate(t === 'friends' ? '/friends' : `/friends?tab=${t}`, { replace: true })
  return (
    <div className="mx-auto flex w-full max-w-[1032px] flex-col gap-5">
      <PageHeader
        title="Друзья"
        subtitle="Управляйте друзьями, заявками и ищите новых людей"
        right={tab !== 'search' && <Button icon="user-plus" onClick={() => setTab('search')}>Найти людей</Button>}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'friends', label: 'Друзья', count: ids.length },
          { value: 'requests', label: 'Заявки', count: rel.incoming.length + rel.outgoing.length },
          { value: 'search', label: 'Поиск людей' },
        ]}
      />
      {!rel.loaded && tab !== 'search' ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : tab === 'friends' ? (
        <FriendsTab ids={ids} />
      ) : tab === 'requests' ? (
        <RequestsTab incoming={rel.incoming} outgoing={rel.outgoing} />
      ) : (
        <SearchTab initial={search.get('q') ?? ''} />
      )}
    </div>
  )
}

