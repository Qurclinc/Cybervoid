import { useState } from 'react'
import { isFullProfile, PAGE_SIZE, postsApi, Role, type PostPublic, type UUID, type UserProfile } from '@/shared/api'
import { PostCard, PostCardSkeleton } from '@/entities/post'
import { UserAvatar, useUser } from '@/entities/user'
import { isStaff, useMe, useRealtimeEvent } from '@/entities/session'
import { LikeButton } from '@/features/post-like'
import { CommentsButton, CommentsSection } from '@/features/comments'
import { PostEditor } from '@/features/post-editor'
import { Badge, Button, ConfirmDialog, Dropdown, EmptyState, Icon, IconButton, Overline, Spinner, useToast } from '@/shared/ui'
import { errorText, navigate, useAsync, useInfiniteScroll } from '@/shared/lib'

/** Бейдж системной роли (Figma: Модератор = ADMIN, Администратор = OWNER) */
export function StaffBadge({ user }: { user: UserProfile | null | undefined }) {
  if (!user || !isFullProfile(user)) return null
  if (user.role === Role.OWNER) return <Badge tone="yellow" icon="crown">Администратор</Badge>
  if (user.role === Role.ADMIN) return <Badge tone="magenta" icon="shield">Модератор</Badge>
  return null
}

function PostItem({ post, onChange, onDelete }: { post: PostPublic; onChange: (p: PostPublic) => void; onDelete: () => void }) {
  const me = useMe()
  const toast = useToast()
  const author = useUser(post.author_id)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const own = post.author_id === me.id
  if (editing) return <PostEditor post={post} onSaved={(p) => { onChange(p); setEditing(false) }} onCancel={() => setEditing(false)} />
  const menuItems = [
    { label: 'Редактировать', icon: 'pencil' as const, onClick: () => setEditing(true), hidden: !own },
    { label: 'Открыть профиль автора', icon: 'user' as const, onClick: () => navigate(`/users/${post.author_id}`), hidden: own },
    '-' as const,
    { label: 'Удалить пост', icon: 'trash-2' as const, onClick: () => setConfirm(true), danger: true, hidden: !(own || isStaff(me)) },
  ]
  const showMenu = own || isStaff(me)
  return (
    <>
      <PostCard
        post={post}
        author={author}
        avatar={<UserAvatar user={author} size="md" />}
        badge={<StaffBadge user={author} />}
        menu={showMenu ? <Dropdown items={menuItems} trigger={(t) => <IconButton icon="ellipsis" size="sm" label="Действия с постом" onClick={t} />} /> : undefined}
        actions={
          <>
            <LikeButton post={post} onChange={onChange} />
            <CommentsButton count={post.comments_count} open={open} onClick={() => setOpen((v) => !v)} />
          </>
        }
      >
        {open && <CommentsSection post={post} onCountChange={(d) => onChange({ ...post, comments_count: Math.max(0, post.comments_count + d) })} />}
      </PostCard>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        icon="trash-2"
        title="Удалить пост?"
        text="Пост, лайки и комментарии к нему будут удалены без возможности восстановления."
        confirmLabel="Удалить"
        onConfirm={async () => {
          try {
            await postsApi.remove(post.id)
            onDelete()
            toast('success', 'Пост удалён')
          } catch (e) {
            toast('error', 'Не удалось удалить', errorText(e))
          }
        }}
      />
    </>
  )
}

interface PostFeedProps {
  /** Лента друзей или стена пользователя */
  userId?: UUID
  /** Редактор над лентой (своя стена) */
  withEditor?: boolean
  autoCompose?: boolean
  /** Подпись «// стена · N постов» */
  wallHeader?: boolean
  emptyState?: React.ReactNode
}

/** Бесконечная лента постов (Figma: FeedColumn / WallColumn) */
export function PostFeed({ userId, withEditor, autoCompose, wallHeader, emptyState }: PostFeedProps) {
  const { data, loading, error, setData, reload } = useAsync((signal) => (userId ? postsApi.byUser(userId, 0, { signal }) : postsApi.feed(0, { signal })), [userId])
  const [more, setMore] = useState(false)
  const [done, setDone] = useState(false)
  const [fresh, setFresh] = useState(0)
  const posts = data ?? []
  // Друзья публикуют посты — в ленте появляется плашка «N новых постов»
  useRealtimeEvent('POST_CREATED', () => {
    if (!userId) setFresh((n) => n + 1)
  })
  const showFresh = () => {
    setFresh(0)
    setDone(false)
    reload()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const hasMore = !done && data !== undefined && data.length >= PAGE_SIZE.posts && posts.length % PAGE_SIZE.posts === 0

  const loadMore = async () => {
    if (more || !hasMore) return
    setMore(true)
    try {
      const next = userId ? await postsApi.byUser(userId, posts.length) : await postsApi.feed(posts.length)
      if (next.length < PAGE_SIZE.posts) setDone(true)
      setData((prev) => [...(prev ?? []), ...next.filter((p) => !prev?.some((x) => x.id === p.id))])
    } catch {
      setDone(true)
    } finally {
      setMore(false)
    }
  }
  const sentinel = useInfiniteScroll(loadMore, hasMore)
  const update = (p: PostPublic) => setData((prev) => (prev ?? []).map((x) => (x.id === p.id ? p : x)))
  const remove = (id: UUID) => setData((prev) => (prev ?? []).filter((x) => x.id !== id))

  return (
    <div className="flex flex-col gap-4">
      {withEditor && <PostEditor autoFocus={autoCompose} onSaved={(p) => setData((prev) => [p, ...(prev ?? [])])} />}
      {wallHeader && (
        <div className="flex items-center justify-between px-1 pt-2">
          <Overline>// стена · {posts.length}{hasMore ? '+' : ''} постов</Overline>
          <span className="text-label text-fg-muted">Сначала новые</span>
        </div>
      )}
      {fresh > 0 && (
        <button
          type="button"
          onClick={showFresh}
          className="sticky top-3 z-10 mx-auto flex animate-fade-in items-center gap-2 rounded-full bg-accent-blue px-4 py-2 text-label font-medium text-fg-on-accent shadow-glow-blue"
        >
          <Icon name="refresh-cw" size={16} />
          {fresh} {fresh % 10 === 1 && fresh % 100 !== 11 ? 'новый пост' : fresh % 10 >= 2 && fresh % 10 <= 4 && (fresh % 100 < 10 || fresh % 100 >= 20) ? 'новых поста' : 'новых постов'} — показать
        </button>
      )}
      {loading && !data && (
        <>
          <PostCardSkeleton />
          <PostCardSkeleton />
        </>
      )}
      {!!error && (
        <EmptyState icon="circle-alert" tone="red" title="Не удалось загрузить" text={errorText(error)} action={<Button variant="secondary" size="sm" icon="refresh-cw" onClick={reload}>Повторить</Button>} />
      )}
      {!loading && !error && posts.length === 0 && emptyState}
      {posts.map((p) => (
        <PostItem key={p.id} post={p} onChange={update} onDelete={() => remove(p.id)} />
      ))}
      <div ref={sentinel} />
      {more && <div className="flex justify-center py-3"><Spinner /></div>}
    </div>
  )
}
