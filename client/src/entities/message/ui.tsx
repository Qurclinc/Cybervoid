import type { ReactNode } from 'react'
import type { AttachmentPublic, MessagePublic } from '@/shared/api'
import { Icon } from '@/shared/ui'
import { cn, formatBytes, formatTime } from '@/shared/lib'

function Attachment({ a }: { a: AttachmentPublic }) {
  if (a.url && a.mime_type.startsWith('image/'))
    return (
      <a href={a.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-[10px]">
        <img src={a.url} alt={a.original_name} className="max-h-72 max-w-[280px] object-cover" loading="lazy" />
      </a>
    )
  if (a.url && a.mime_type.startsWith('video/')) return <video src={a.url} controls className="max-h-72 max-w-[320px] rounded-[10px]" />
  if (a.url && a.mime_type.startsWith('audio/')) return <audio src={a.url} controls className="w-64" />
  return (
    <a
      href={a.url ?? undefined}
      download={a.original_name}
      target="_blank"
      rel="noopener noreferrer"
      className="flex w-[260px] max-w-full items-center gap-2.5 rounded-[10px] bg-bg-deep/60 py-2 pr-3 pl-2 hover:bg-bg-deep"
    >
      <span className="flex size-9 items-center justify-center rounded-lg bg-accent-cyan/14 text-accent-cyan">
        <Icon name="file-text" size={18} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-label font-medium text-fg-default">{a.original_name}</span>
        <span className="font-mono text-caption text-fg-muted">{formatBytes(a.size_bytes)}</span>
      </span>
      <Icon name="download" size={16} className="text-fg-muted" />
    </a>
  )
}

interface MessageBubbleProps {
  message: MessagePublic
  own: boolean
  /** Имя отправителя над текстом (группы) */
  sender?: { name: string; color: string }
  /** Меню действий (появляется при наведении) */
  menu?: ReactNode
}

/** Пузырь сообщения (Figma: MessageBubble in/out × text/deleted/file/image) */
export function MessageBubble({ message, own, sender, menu }: MessageBubbleProps) {
  const deleted = !!message.deleted_at
  return (
    <div className={cn('group/msg flex max-w-full items-start gap-1', own ? 'flex-row-reverse' : 'flex-row')}>
      <div
        className={cn(
          'flex max-w-[440px] min-w-0 flex-col gap-1 px-3 pt-2 pb-1.5',
          own ? 'rounded-[16px_16px_4px_16px]' : 'rounded-[16px_16px_16px_4px]',
          deleted ? 'border border-dashed border-line-strong' : own ? 'border border-accent-blue/25 bg-accent-blue-deep' : 'bg-bg-elevated',
        )}
      >
        {sender && !deleted && (
          <span className="text-caption font-medium" style={{ color: sender.color }}>
            {sender.name}
          </span>
        )}
        {deleted ? (
          <span className="flex items-center gap-1.5 text-body text-fg-faint italic">
            <Icon name="ban" size={14} /> Сообщение удалено
          </span>
        ) : (
          <>
            {message.attachments.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-0.5">
                {message.attachments.map((a) => (
                  <Attachment key={a.id} a={a} />
                ))}
              </div>
            )}
            {message.payload && <p className="text-body break-words whitespace-pre-wrap text-fg-default">{message.payload}</p>}
          </>
        )}
        <span className="flex items-center justify-end gap-1.5">
          {message.edited_at && !deleted && <span className={cn('text-caption', own ? 'text-fg-secondary' : 'text-fg-muted')}>изм.</span>}
          <span className={cn('font-mono text-caption', own ? 'text-fg-secondary' : 'text-fg-faint')}>{formatTime(message.created_at)}</span>
        </span>
      </div>
      {menu && !deleted && <div className="opacity-0 transition-opacity group-hover/msg:opacity-100 focus-within:opacity-100">{menu}</div>}
    </div>
  )
}

/** Разделитель дней (Figma: DateSeparator) */
export function DateSeparator({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="h-px flex-1 bg-line-default" />
      <span className="font-mono text-caption text-fg-faint">{label}</span>
      <span className="h-px flex-1 bg-line-default" />
    </div>
  )
}
