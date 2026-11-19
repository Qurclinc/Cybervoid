import type { ReactNode } from 'react'
import type { PostPublic, UserProfile } from '@/shared/api'
import { Markdown, Skeleton } from '@/shared/ui'
import { Link, formatRelative } from '@/shared/lib'

interface PostCardProps {
  post: PostPublic
  author: UserProfile | null | undefined
  avatar: ReactNode
  /** Бейдж роли автора и т.п. */
  badge?: ReactNode
  /** Меню ⋯ */
  menu?: ReactNode
  /** Лайк, комментарии */
  actions: ReactNode
  /** Раскрытые комментарии */
  children?: ReactNode
}

/** Карточка поста (Figma: PostCard = PostHeader + Markdown + PostActions) */
export function PostCard({ post, author, avatar, badge, menu, actions, children }: PostCardProps) {
  return (
    <article className="flex flex-col gap-4 rounded-card border border-line-subtle bg-bg-surface px-5 pt-[18px] pb-3.5">
      <header className="flex items-center gap-3">
        {author ? <Link to={`/users/${author.id}`}>{avatar}</Link> : avatar}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2">
            {author ? (
              <Link to={`/users/${author.id}`} className="truncate text-body font-medium text-fg-default hover:underline">
                {author.display_name}
              </Link>
            ) : author === undefined ? (
              <Skeleton className="h-3 w-28" />
            ) : (
              <span className="text-body font-medium text-fg-muted">Удалённый аккаунт</span>
            )}
            {badge}
          </div>
          <span className="truncate font-mono text-caption text-fg-faint">
            {author && `@${author.username} · `}
            {formatRelative(post.created_at)}
            {post.updated_at && <span className="text-fg-disabled"> · изменено</span>}
          </span>
        </div>
        {menu}
      </header>
      <div className="flex flex-col gap-3">
        <h2 className="text-h2 font-semibold break-words text-fg-default">{post.title}</h2>
        <Markdown source={post.content} />
      </div>
      <footer className="flex items-center gap-1 pt-1">{actions}</footer>
      {children}
    </article>
  )
}

/** Скелетон карточки поста (Figma: PostCard / skeleton) */
export function PostCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-card border border-line-subtle bg-bg-surface px-5 py-[18px]">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-36" />
          <Skeleton className="h-2.5 w-24" />
        </div>
      </div>
      <Skeleton className="h-[18px] w-80" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-3/5" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-7 w-14 rounded-lg" />
        <Skeleton className="h-7 w-14 rounded-lg" />
      </div>
    </div>
  )
}
