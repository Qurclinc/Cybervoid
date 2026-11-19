import type { ReactNode } from 'react'
import type { CommentPublic, UserProfile } from '@/shared/api'
import { Link, formatRelative } from '@/shared/lib'

/** Комментарий (Figma: CommentItem) */
export function CommentItem({ comment, author, avatar, menu }: { comment: CommentPublic; author: UserProfile | null | undefined; avatar: ReactNode; menu?: ReactNode }) {
  return (
    <div className="group/cm flex gap-2.5">
      {avatar}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-2">
          {author ? (
            <Link to={`/users/${author.id}`} className="text-label font-medium text-fg-default hover:underline">{author.display_name}</Link>
          ) : (
            <span className="text-label font-medium text-fg-muted">{author === undefined ? '…' : 'Удалённый аккаунт'}</span>
          )}
          <span className="font-mono text-caption text-fg-faint">{formatRelative(comment.created_at)}</span>
          <span className="flex-1" />
          {menu && <span className="opacity-0 transition-opacity group-hover/cm:opacity-100 focus-within:opacity-100">{menu}</span>}
        </div>
        <p className="text-body break-words whitespace-pre-wrap text-fg-secondary">{comment.content}</p>
      </div>
    </div>
  )
}
