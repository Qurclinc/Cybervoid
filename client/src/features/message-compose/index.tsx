import { useEffect, useRef, useState } from 'react'
import { LIMITS, mediaApi, messagesApi, type AttachmentCreate, type MessagePublic, type UUID } from '@/shared/api'
import { Icon, IconButton, Spinner, useToast } from '@/shared/ui'
import { cn, errorText, formatBytes } from '@/shared/lib'

interface Pending {
  key: string
  file: File
  meta?: AttachmentCreate
  error?: boolean
}

interface ComposerProps {
  chatId: UUID
  /** Правка сообщения: текст подставляется, отправка вызывает onEditSubmit */
  editing?: MessagePublic | null
  onEditSubmit?: (text: string) => Promise<void>
  onEditCancel?: () => void
  onSent: (m: MessagePublic) => void
  /** Сервер отказал в отправке (заблокирован или ограничено приватностью) */
  onForbidden: () => void
}

let seq = 0

/** Поле ввода сообщения с вложениями (Figma: Composer + AttachmentChip) */
export function Composer({ chatId, editing, onEditSubmit, onEditCancel, onSent, onForbidden }: ComposerProps) {
  const toast = useToast()
  const [text, setText] = useState('')
  const [files, setFiles] = useState<Pending[]>([])
  const [sending, setSending] = useState(false)
  const ta = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const [prevEditing, setPrevEditing] = useState(editing)
  if (prevEditing !== editing) {
    setPrevEditing(editing)
    setText(editing ? editing.payload : '')
  }
  useEffect(() => {
    ta.current?.focus()
  }, [editing, chatId])
  useEffect(() => {
    const el = ta.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }, [text])

  const addFiles = (list: FileList | null) => {
    if (!list) return
    const room = LIMITS.message.attachments.max - files.length
    const picked = Array.from(list).slice(0, room)
    for (const file of picked) {
      if (file.size > LIMITS.file.attachmentMaxBytes) {
        toast('error', `${file.name}: больше 50 МБ`)
        continue
      }
      const key = `f${++seq}`
      setFiles((f) => [...f, { key, file }])
      mediaApi
        .uploadAttachment(file)
        .then((meta) => setFiles((f) => f.map((p) => (p.key === key ? { ...p, meta } : p))))
        .catch((e) => {
          setFiles((f) => f.map((p) => (p.key === key ? { ...p, error: true } : p)))
          toast('error', `Не удалось загрузить ${file.name}`, errorText(e))
        })
    }
    if (fileInput.current) fileInput.current.value = ''
  }

  const uploading = files.some((f) => !f.meta && !f.error)
  const ready = files.filter((f) => f.meta).map((f) => f.meta!)
  const canSend = !sending && !uploading && (editing ? !!text.trim() : !!text.trim() || ready.length > 0)

  const submit = async () => {
    if (!canSend) return
    setSending(true)
    try {
      if (editing && onEditSubmit) {
        await onEditSubmit(text.trim())
      } else {
        const msg = await messagesApi.send({ chat_id: chatId, payload: text.trim(), attachments: ready })
        onSent(msg)
        setFiles([])
      }
      setText('')
    } catch (e) {
      const status = (e as { status?: number }).status
      if (!editing && (status === 403 || (status === 400 && !ready.length))) onForbidden()
      else toast('error', editing ? 'Не удалось изменить' : 'Не удалось отправить', errorText(e))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-line-subtle px-4 pt-3 pb-4">
      {editing && (
        <div className="flex items-center gap-2.5 rounded-[10px] border-l-[3px] border-accent-blue bg-bg-surface py-1.5 pr-1.5 pl-3">
          <Icon name="pencil" size={14} className="text-accent-blue" />
          <span className="flex-1 truncate text-caption text-fg-muted">
            <span className="text-accent-blue">Редактирование: </span>
            {editing.payload}
          </span>
          <IconButton icon="x" size="sm" label="Отменить редактирование" onClick={onEditCancel} />
        </div>
      )}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((f) => (
            <span key={f.key} className={cn('flex items-center gap-2 rounded-[10px] border bg-bg-surface py-1.5 pr-1.5 pl-2.5', f.error ? 'border-accent-red/50' : 'border-line-default')}>
              {f.meta || f.error ? <Icon name={f.error ? 'circle-alert' : 'file-text'} size={16} className={f.error ? 'text-accent-red' : 'text-accent-cyan'} /> : <Spinner size="sm" />}
              <span className="max-w-[180px] truncate text-label font-medium">{f.file.name}</span>
              <span className="font-mono text-caption text-fg-faint">{formatBytes(f.file.size)}</span>
              <IconButton icon="x" size="sm" label="Убрать" onClick={() => setFiles((list) => list.filter((p) => p.key !== f.key))} />
            </span>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2.5">
        {!editing && <IconButton icon="paperclip" label="Прикрепить файл" disabled={files.length >= LIMITS.message.attachments.max} onClick={() => fileInput.current?.click()} />}
        <div className="flex flex-1 items-center rounded-xl border border-line-default bg-bg-deep px-3.5 py-[9px] transition-[border,box-shadow] focus-within:border-accent-blue focus-within:shadow-[0_0_0_3px_rgb(122_162_247/0.18)]">
          <textarea
            ref={ta}
            rows={1}
            value={text}
            maxLength={LIMITS.message.payload.max}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                submit()
              } else if (e.key === 'Escape' && editing) onEditCancel?.()
            }}
            placeholder="Сообщение…"
            className="max-h-[180px] w-full resize-none bg-transparent text-body text-fg-default outline-none placeholder:text-fg-faint"
          />
        </div>
        <IconButton icon={editing ? 'check' : 'send'} variant="primary" label={editing ? 'Сохранить' : 'Отправить'} disabled={!canSend} onClick={submit} />
      </div>
      <span className="font-mono text-caption text-fg-disabled">Enter — отправить · Shift+Enter — новая строка</span>
      <input ref={fileInput} type="file" multiple hidden onChange={(e) => addFiles(e.target.files)} />
    </div>
  )
}

/** Вместо поля ввода, если писать нельзя (Figma: ComposerBlocked) */
export function ComposerBlocked({ onDelete }: { onDelete?: () => void }) {
  return (
    <div className="flex items-center gap-3 border-t border-line-subtle bg-bg-deep px-5 py-4">
      <span className="flex size-9 items-center justify-center rounded-[10px] bg-accent-red/12 text-accent-red">
        <Icon name="message-circle-off" size={18} />
      </span>
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="text-body font-medium text-fg-default">Вы не можете писать этому пользователю</span>
        <span className="text-caption text-fg-muted">Он ограничил входящие сообщения или добавил вас в чёрный список. История переписки сохранена.</span>
      </div>
      {onDelete && (
        <button type="button" onClick={onDelete} className="flex h-8 items-center gap-1.5 rounded-lg px-3 text-label font-medium text-fg-secondary hover:bg-bg-highlight">
          <Icon name="trash-2" size={16} /> Удалить чат
        </button>
      )}
    </div>
  )
}
