import { useEffect } from 'react'
import { isApiError, isFullProfile, usersApi } from '@/shared/api'
import { useMe } from '@/entities/session'
import { otherId, useRelation, useRelations } from '@/entities/friendship'
import { primeUser, UserAvatar, useUser } from '@/entities/user'
import { ProfileHeader } from '@/widgets/profile-header'
import { PostFeed } from '@/widgets/post-feed'
import { Button, Card, EmptyState, Icon, Skeleton } from '@/shared/ui'
import { Link, navigate, useAsync, useLocation } from '@/shared/lib'

function FriendTile({ id }: { id: string }) {
  const u = useUser(id)
  return (
    <Link to={`/users/${id}`} className="flex flex-col items-center gap-2 rounded-xl px-1 pt-3 pb-2.5 hover:bg-bg-highlight/50">
      <UserAvatar user={u} size="lg" />
      <span className="w-full truncate text-center text-caption font-medium text-fg-secondary">{u?.display_name.split(' ')[0] ?? '…'}</span>
    </Link>
  )
}

function FriendsCard({ meId }: { meId: string }) {
  const rel = useRelations(meId)
  const ids = rel.friends.map((f) => otherId(f, meId))
  return (
    <Card title={`// друзья · ${ids.length}`} action={<Link to="/friends" className="text-label font-medium text-accent-blue">Все</Link>}>
      {ids.length ? (
        <div className="grid grid-cols-3">{ids.slice(0, 6).map((id) => <FriendTile key={id} id={id} />)}</div>
      ) : (
        <p className="text-body text-fg-muted">Друзей пока нет.</p>
      )}
    </Card>
  )
}

const REL_TEXT = { none: 'Вы не друзья', friend: 'Вы друзья', outgoing: 'Ваша заявка ждёт ответа', incoming: 'Хочет добавить вас в друзья', blocked: 'В вашем чёрном списке' } as const

function AboutCard({ userId, meId }: { userId: string; meId: string }) {
  const rel = useRelation(meId, userId)
  return (
    <Card title="// профиль">
      <div className="flex items-center gap-2.5 text-body text-fg-secondary">
        <Icon name={rel.kind === 'friend' ? 'user-check' : rel.kind === 'blocked' ? 'ban' : 'user'} size={18} className="text-fg-muted" />
        {REL_TEXT[rel.kind]}
      </div>
    </Card>
  )
}

/** Профиль /users/:userId (Figma: 02 · Профиль — свой, превью, чужой, вы в ЧС) */
export function ProfilePage({ userId }: { userId: string }) {
  const me = useMe()
  const { search } = useLocation()
  const isMe = userId === me.id
  const preview = isMe && search.get('preview') === '1'
  const rel = useRelations(me.id)
  const { data: user, error, loading, setData: setUser } = useAsync((signal) => (isMe ? Promise.resolve(me) : usersApi.getById(userId, { signal })), [userId, isMe, me])

  useEffect(() => {
    if (user) primeUser(user)
  }, [user])

  if (loading)
    return (
      <div className="mx-auto flex w-full max-w-[1032px] flex-col gap-6">
        <Skeleton className="h-[290px] w-full rounded-[20px]" />
        <Skeleton className="h-48 w-full rounded-card" />
      </div>
    )
  if (error || !user)
    return (
      <div className="mx-auto w-full max-w-[1032px]">
        <EmptyState icon="user-x" title={isApiError(error, 404) ? 'Пользователь не найден' : 'Не удалось загрузить профиль'} text="Возможно, аккаунт удалён." action={<Button size="sm" icon="arrow-left" onClick={() => navigate('/')}>В ленту</Button>} />
      </div>
    )

  const restricted = !isFullProfile(user)
  return (
    <div className="mx-auto flex w-full max-w-[1032px] flex-col gap-6">
      {preview && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-accent-cyan/30 bg-accent-cyan/8 py-2 pr-2 pl-4">
          <Icon name="eye" size={18} className="text-accent-cyan" />
          <p className="flex-1 text-body text-fg-secondary">
            <b className="font-semibold text-accent-cyan">Режим просмотра.</b> Так ваш профиль видят другие пользователи.
          </p>
          <Button variant="secondary" size="sm" icon="x" onClick={() => navigate(`/users/${me.id}`, { replace: true })}>Выйти из превью</Button>
        </div>
      )}
      <ProfileHeader
        user={user}
        preview={preview}
        friendsCount={isMe ? rel.friends.length : undefined}
        onUserUpdated={(updated) => setUser(updated)}
      />
      {restricted ? (
        <EmptyState icon="lock" tone="red" title="Профиль недоступен" text="Пользователь ограничил доступ к своей странице. Публикации и личные сообщения скрыты." />
      ) : (
        <div className="flex items-start gap-6">
          <div className="min-w-0 flex-1">
            <PostFeed
              userId={user.id}
              withEditor={isMe && !preview}
              autoCompose={isMe && search.get('compose') === '1'}
              wallHeader
              emptyState={
                isMe ? (
                  <EmptyState icon="pen-line" tone="magenta" title="На стене тихо" text="Напишите первый пост — Markdown поддерживается." />
                ) : (
                  <EmptyState icon="file-text" title="Пока нет постов" text={`${user.display_name} ещё ничего не публиковал(а).`} />
                )
              }
            />
          </div>
          <aside className="flex w-[320px] shrink-0 flex-col gap-4 max-lg:hidden">
            {isMe ? (
              <>
                <FriendsCard meId={me.id} />
                <Card title="// приватность">
                  <p className="text-body text-fg-secondary">Кто может писать вам и видеть ваш статус.</p>
                  <Link to="/settings/privacy" className="text-label font-medium text-accent-blue hover:underline">Изменить в настройках →</Link>
                </Card>
              </>
            ) : (
              <AboutCard userId={user.id} meId={me.id} />
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
