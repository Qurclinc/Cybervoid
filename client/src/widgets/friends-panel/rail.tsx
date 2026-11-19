import { useState } from 'react'
import { otherId, useRelations } from '@/entities/friendship'
import { useMe } from '@/entities/session'
import { UserRowMini, useUser } from '@/entities/user'
import { useFriendshipActions } from '@/features/friendship'
import { useOpenPrivateChat } from '@/features/chat-create'
import { Card, IconButton, Input } from '@/shared/ui'
import { Link, navigate } from '@/shared/lib'
import type { FriendshipPublic, UUID } from '@/shared/api'

function RequestRow({ f }: { f: FriendshipPublic }) {
  const user = useUser(f.requester_id)
  const { accept, decline, busy } = useFriendshipActions()
  return (
    <UserRowMini
      user={user}
      right={
        <>
          <IconButton icon="check" size="sm" variant="primary" label="Принять" disabled={!!busy} onClick={() => accept(f.id)} />
          <IconButton icon="x" size="sm" label="Отклонить" disabled={!!busy} onClick={() => decline(f.id)} />
        </>
      }
    />
  )
}

function FriendRow({ id }: { id: UUID }) {
  const user = useUser(id)
  const { open, busy } = useOpenPrivateChat()
  return <UserRowMini user={user} right={<IconButton icon="message-circle" size="sm" label="Написать" disabled={busy} onClick={() => open(id)} />} />
}

/** Правая колонка ленты: поиск людей, заявки, друзья (Figma: Лента / RightRail) */
export function FeedRail() {
  const me = useMe()
  const rel = useRelations(me.id)
  const [q, setQ] = useState('')
  const friends = rel.friends.map((f) => otherId(f, me.id))
  return (
    <aside className="flex w-[320px] shrink-0 flex-col gap-4 max-xl:hidden">
      <form onSubmit={(e) => { e.preventDefault(); navigate(`/friends?tab=search&q=${encodeURIComponent(q)}`) }}>
        <Input leftIcon="search" placeholder="Найти людей…" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      {rel.incoming.length > 0 && (
        <Card title={`// заявки в друзья · ${rel.incoming.length}`} action={<Link to="/friends?tab=requests" className="text-label font-medium text-accent-blue">Все</Link>}>
          <div className="flex flex-col">{rel.incoming.slice(0, 3).map((f) => <RequestRow key={f.id} f={f} />)}</div>
        </Card>
      )}
      <Card title={`// друзья · ${friends.length}`} action={<Link to="/friends" className="text-label font-medium text-accent-blue">Все</Link>}>
        {friends.length ? (
          <div className="flex flex-col">{friends.slice(0, 6).map((id) => <FriendRow key={id} id={id} />)}</div>
        ) : (
          <p className="text-body text-fg-muted">Пока никого. <Link to="/friends?tab=search" className="text-accent-blue hover:underline">Найти людей →</Link></p>
        )}
      </Card>
      <p className="text-center font-mono text-caption text-fg-disabled">cybervoid v0.1 · курсовой проект · 2026</p>
    </aside>
  )
}
