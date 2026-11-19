import type { ReactNode } from 'react'
import { ChatMemberRole } from '@/shared/api'
import { Badge, CountBadge } from '@/shared/ui'
import { cn } from '@/shared/lib'

/** Бейдж роли участника (Figma: Владелец — yellow crown, Админ — blue shield) */
export function RoleBadge({ role }: { role: ChatMemberRole }) {
  if (role === ChatMemberRole.OWNER) return <Badge tone="yellow" icon="crown">Владелец</Badge>
  if (role === ChatMemberRole.ADMIN) return <Badge tone="blue" icon="shield">Админ</Badge>
  return null
}

interface ChatListItemProps {
  avatar: ReactNode
  title: string
  preview: string
  time?: string
  unread?: number
  active?: boolean
  onClick: () => void
}

/** Элемент списка чатов (Figma: ChatListItem default / active / unread) */
export function ChatListItem({ avatar, title, preview, time, unread = 0, active, onClick }: ChatListItemProps) {
  const strong = active || unread > 0
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors', active ? 'bg-accent-blue/12' : 'hover:bg-bg-highlight/60')}
    >
      {avatar}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span className={cn('flex-1 truncate text-body font-medium', strong ? 'text-fg-default' : 'text-fg-secondary')}>{title}</span>
          {time && <span className={cn('font-mono text-caption', unread ? 'text-accent-blue' : 'text-fg-faint')}>{time}</span>}
        </span>
        <span className="flex items-center gap-2">
          <span className={cn('flex-1 truncate text-body', unread ? 'text-fg-secondary' : 'text-fg-muted')}>{preview}</span>
          {unread > 0 && <CountBadge count={unread} />}
        </span>
      </span>
    </button>
  )
}
