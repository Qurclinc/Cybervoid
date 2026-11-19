import type { UUID, UserProfile } from '@/shared/api'
import { Avatar, Skeleton, type AvatarSize } from '@/shared/ui'
import { Link, cn } from '@/shared/lib'
import { DELETED_NAME, useUser } from './model'

/** Аватар пользователя: картинка из S3 или градиент по id */
export function UserAvatar({ user, size = 'md', online, className }: { user: UserProfile | null | undefined; size?: AvatarSize; online?: boolean; className?: string }) {
  return <Avatar src={user?.avatar_url} name={user?.display_name ?? DELETED_NAME} seed={user?.id} size={size} online={online} className={className} />
}

/** Аватар по id (с подгрузкой профиля) */
export function UserAvatarById({ id, size = 'md', className }: { id: UUID | null; size?: AvatarSize; className?: string }) {
  const user = useUser(id)
  if (user === undefined) return <Skeleton className={cn('shrink-0 rounded-full', size === 'sm' ? 'size-8' : size === 'xs' ? 'size-6' : size === 'lg' ? 'size-14' : 'size-10', className)} />
  return <UserAvatar user={user} size={size} className={className} />
}

/** Строка «аватар + имя + @username» для списков (Figma: MiniUserRow) */
export function UserRowMini({ user, sub, right, link = true }: { user: UserProfile | null | undefined; sub?: React.ReactNode; right?: React.ReactNode; link?: boolean }) {
  const body = (
    <>
      <UserAvatar user={user} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-label font-medium text-fg-default">{user?.display_name ?? (user === undefined ? '…' : DELETED_NAME)}</span>
        <span className="truncate font-mono text-caption text-fg-faint">{sub ?? (user ? `@${user.username}` : '')}</span>
      </span>
    </>
  )
  return (
    <div className="flex items-center gap-2.5 py-1.5">
      {link && user ? (
        <Link to={`/users/${user.id}`} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg hover:opacity-90">{body}</Link>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-2.5">{body}</span>
      )}
      {right}
    </div>
  )
}

/** Карточка пользователя в списках (Figma: UserRow) — действия приходят слотом */
export function UserCard({ user, meta, actions }: { user: UserProfile | null | undefined; meta?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3.5 rounded-[14px] border border-line-subtle bg-bg-surface py-3 pr-4 pl-3">
      {user ? (
        <Link to={`/users/${user.id}`}><UserAvatar user={user} size="lg" /></Link>
      ) : (
        <Skeleton className="size-14 rounded-full" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {user ? (
          <Link to={`/users/${user.id}`} className="truncate text-body font-medium text-fg-default hover:underline">{user.display_name}</Link>
        ) : (
          <Skeleton className="h-3 w-32" />
        )}
        <span className="truncate font-mono text-caption text-fg-faint">{user ? `@${user.username}` : ''}</span>
        {meta && <span className="truncate text-caption text-fg-muted">{meta}</span>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}
