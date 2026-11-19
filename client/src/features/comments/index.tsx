import { useState, type FormEvent } from 'react'
import { commentsApi, LIMITS, PAGE_SIZE, type CommentPublic, type PostPublic } from '@/shared/api'
import { CommentItem } from '@/entities/comment'
import { UserAvatar, UserAvatarById, useUser } from '@/entities/user'
import { isStaff, useMe } from '@/entities/session'
import { Dropdown, Icon, IconButton, Spinner, fieldBox, useToast } from '@/shared/ui'
import { cn, errorText, useAsync } from '@/shared/lib'

/** Кнопка-счётчик комментариев (Figma: ReactionButton kind=comment) */
export function CommentsButton({ count, open, onClick }: { count: number; open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={cn('flex h-8 items-center gap-1.5 rounded-lg px-2.5 transition-colors', open ? 'bg-accent-blue/10 text-accent-blue' : 'text-fg-muted hover:bg-bg-highlight')}
    >
      <Icon name="message-circle" size={18} />
      <span className="font-mono text-caption">{count}</span>
    </button>
  )
}

function Row({ comment, canDelete, onChanged, onDeleted }: { comment: CommentPublic; canDelete: boolean; onChanged: (c: CommentPublic) => void; onDeleted: () => void }) {
  const me = useMe()
  const toast = useToast()
  const author = useUser(comment.user_id)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(comment.content)
  const own = comment.user_id === me.id
  const save = async () => {
    try {
      onChanged(await commentsApi.update(comment.id, { content: text.trim() }))
      setEditing(false)
    } catch (e) {
      toast('error', 'Не удалось изменить', errorText(e))
    }
  }
  const del = async () => {
    try {
      await commentsApi.remove(comment.id)
      onDeleted()
    } catch (e) {
      toast('error', 'Не удалось удалить', errorText(e))
    }
  }
  if (editing)
    return (
      <div className="flex gap-2.5">
        <UserAvatar user={author} size="sm" />
        <div className={cn(fieldBox(), 'h-10 flex-1')}>
          <input autoFocus value={text} maxLength={LIMITS.comment.content.max} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false) }} className="h-full flex-1 bg-transparent text-body outline-none" />
        </div>
        <IconButton icon="check" variant="primary" label="Сохранить" onClick={save} disabled={!text.trim()} />
        <IconButton icon="x" label="Отмена" onClick={() => setEditing(false)} />
      </div>
    )
  const items = [
    { label: 'Редактировать', icon: 'pencil' as const, onClick: () => setEditing(true), hidden: !own },
    { label: 'Удалить', icon: 'trash-2' as const, onClick: del, danger: true, hidden: !(own || canDelete) },
  ]
  return (
    <CommentItem
      comment={comment}
      author={author}
      avatar={<UserAvatar user={author} size="sm" />}
      menu={items.some((i) => !i.hidden) ? <Dropdown items={items} trigger={(t) => <IconButton icon="ellipsis" size="sm" label="Действия" onClick={t} />} /> : undefined}
    />
  )
}

/** Раскрытые комментарии к посту: список, «показать ещё», поле ввода (Figma: Comments + CommentComposer) */
export function CommentsSection({ post, onCountChange }: { post: PostPublic; onCountChange: (delta: number) => void }) {
  const me = useMe()
  const toast = useToast()
  const { data, loading, error, setData } = useAsync((signal) => commentsApi.list(post.id, 0, { signal }), [post.id])
  const [more, setMore] = useState(false)
  const [done, setDone] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const list = data ?? []
  const hasMore = !done && data !== undefined && data.length >= PAGE_SIZE.comments && list.length < post.comments_count

  const loadMore = async () => {
    setMore(true)
    try {
      const next = await commentsApi.list(post.id, list.length)
      if (next.length < PAGE_SIZE.comments) setDone(true)
      setData((prev) => [...(prev ?? []), ...next.filter((c) => !prev?.some((p) => p.id === c.id))])
    } finally {
      setMore(false)
    }
  }
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setSending(true)
    try {
      const c = await commentsApi.create({ post_id: post.id, content: text.trim() })
      setData((prev) => [...(prev ?? []), c])
      onCountChange(1)
      setText('')
    } catch (err) {
      toast('error', 'Не удалось отправить', errorText(err))
    } finally {
      setSending(false)
    }
  }
  const canModerate = post.author_id === me.id || isStaff(me)

  return (
    <div className="flex flex-col gap-3.5 border-t border-line-subtle pt-4">
      {loading && <div className="flex justify-center py-2"><Spinner size="sm" /></div>}
      {!!error && <p className="text-caption text-accent-red">{errorText(error)}</p>}
      {list.map((c) => (
        <Row
          key={c.id}
          comment={c}
          canDelete={canModerate}
          onChanged={(nc) => setData((prev) => (prev ?? []).map((x) => (x.id === nc.id ? nc : x)))}
          onDeleted={() => {
            setData((prev) => (prev ?? []).filter((x) => x.id !== c.id))
            onCountChange(-1)
          }}
        />
      ))}
      {hasMore && (
        <button type="button" onClick={loadMore} disabled={more} className="self-start text-label font-medium text-accent-blue hover:underline">
          {more ? 'Загружаем…' : `Показать ещё ${post.comments_count - list.length}`}
        </button>
      )}
      <form onSubmit={send} className="flex items-center gap-2.5">
        <UserAvatarById id={me.id} size="sm" />
        <div className={cn(fieldBox(), 'h-10 flex-1')}>
          <input value={text} maxLength={LIMITS.comment.content.max} onChange={(e) => setText(e.target.value)} placeholder="Написать комментарий…" className="h-full flex-1 bg-transparent text-body outline-none placeholder:text-fg-faint" />
        </div>
        <IconButton icon={sending ? 'loader-circle' : 'send'} variant="primary" label="Отправить" type="submit" disabled={!text.trim() || sending} />
      </form>
    </div>
  )
}
