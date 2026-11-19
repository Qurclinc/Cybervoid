import { useState } from 'react'
import { likesApi, type PostPublic } from '@/shared/api'
import { Icon, useToast } from '@/shared/ui'
import { cn, errorText } from '@/shared/lib'

/** Лайк с оптимистичным обновлением и откатом (Figma: ReactionButton kind=like) */
export function LikeButton({ post, onChange }: { post: PostPublic; onChange: (p: PostPublic) => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    if (busy) return
    const optimistic = { ...post, is_liked: !post.is_liked, likes_count: post.likes_count + (post.is_liked ? -1 : 1) }
    onChange(optimistic)
    setBusy(true)
    try {
      const liked = await likesApi.toggle(post.id)
      if (liked !== optimistic.is_liked) onChange({ ...post, is_liked: liked, likes_count: post.likes_count + (liked ? 1 : 0) - (post.is_liked ? 1 : 0) })
    } catch (e) {
      onChange(post)
      toast('error', 'Не удалось поставить лайк', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={post.is_liked}
      className={cn('flex h-8 items-center gap-1.5 rounded-lg px-2.5 transition-colors', post.is_liked ? 'bg-accent-red/10 text-accent-red' : 'text-fg-muted hover:bg-bg-highlight')}
    >
      <Icon name="heart" size={18} filled={post.is_liked} />
      <span className="font-mono text-caption">{post.likes_count}</span>
    </button>
  )
}
