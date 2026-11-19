import { useEffect, useRef, useState } from 'react'
import { LIMITS, postsApi, type PostPublic } from '@/shared/api'
import { UserAvatar } from '@/entities/user'
import { useMe } from '@/entities/session'
import { Button, IconButton, Markdown, Segmented, useToast, type IconName } from '@/shared/ui'
import { cn, errorText } from '@/shared/lib'

type Mode = 'write' | 'preview' | 'split'

/** Действие тулбара: обернуть выделение или добавить префикс строкам */
type Tool = { icon: IconName; label: string; wrap?: [string, string]; prefix?: string; block?: [string, string] }
const TOOLS: Array<Tool | '|'> = [
  { icon: 'heading', label: 'Заголовок', prefix: '## ' },
  { icon: 'bold', label: 'Жирный', wrap: ['**', '**'] },
  { icon: 'italic', label: 'Курсив', wrap: ['*', '*'] },
  { icon: 'strikethrough', label: 'Зачёркнутый', wrap: ['~~', '~~'] },
  '|',
  { icon: 'code', label: 'Код', wrap: ['`', '`'] },
  { icon: 'square-code', label: 'Блок кода', block: ['```\n', '\n```'] },
  { icon: 'link', label: 'Ссылка', wrap: ['[', '](https://)'] },
  '|',
  { icon: 'text-quote', label: 'Цитата', prefix: '> ' },
  { icon: 'list', label: 'Список', prefix: '- ' },
  { icon: 'list-ordered', label: 'Нумерованный список', prefix: '1. ' },
]

/** Поле Markdown с номерами строк: textarea поверх «зеркала», поэтому нумерация верна и при переносах */
function SourceArea({ value, onChange, taRef, onSubmit, dense }: { value: string; onChange: (v: string) => void; taRef: React.RefObject<HTMLTextAreaElement | null>; onSubmit: () => void; dense?: boolean }) {
  const lines = value.split('\n')
  return (
    <div className={cn('relative font-mono text-mono', dense ? 'min-h-[220px]' : 'min-h-[140px]')}>
      <div aria-hidden className="flex flex-col">
        {lines.map((l, i) => (
          <div key={i} className="flex gap-3">
            <span className="w-[18px] shrink-0 text-right text-fg-disabled select-none">{i + 1}</span>
            <span className="invisible min-w-0 flex-1 break-words whitespace-pre-wrap">{l || ' '}</span>
          </div>
        ))}
      </div>
      <textarea
        ref={taRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            onSubmit()
          }
        }}
        maxLength={LIMITS.post.content.max}
        spellCheck={false}
        placeholder="## Заголовок раздела&#10;Текст с **жирным**, `кодом` и [ссылками](https://)…"
        className="absolute inset-0 left-[30px] resize-none overflow-hidden bg-transparent break-words whitespace-pre-wrap text-fg-secondary caret-accent-blue outline-none placeholder:text-fg-faint"
      />
    </div>
  )
}

interface PostEditorProps {
  /** Правка существующего поста */
  post?: PostPublic
  /** Начать сразу в режиме ввода (кнопка «Написать пост» в сайдбаре) */
  autoFocus?: boolean
  onSaved: (post: PostPublic) => void
  onCancel?: () => void
}

/** Markdown-редактор поста (Figma: PostEditor idle / write / preview / split) */
export function PostEditor({ post, autoFocus, onSaved, onCancel }: PostEditorProps) {
  const me = useMe()
  const toast = useToast()
  const [open, setOpen] = useState(!!post || !!autoFocus)
  const [mode, setMode] = useState<Mode>('write')
  const [title, setTitle] = useState(post?.title ?? '')
  const [content, setContent] = useState(post?.content ?? '')
  const [saving, setSaving] = useState(false)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open && autoFocus) titleRef.current?.focus()
  }, [open, autoFocus])

  const canSave = title.trim().length >= LIMITS.post.title.min && content.trim().length >= LIMITS.post.content.min && !saving

  const apply = (tool: Tool) => {
    const ta = taRef.current
    if (mode === 'preview') setMode('write')
    const start = ta?.selectionStart ?? content.length
    const end = ta?.selectionEnd ?? content.length
    const sel = content.slice(start, end)
    let next = content
    let cursor = end
    if (tool.wrap || tool.block) {
      const [a, b] = tool.wrap ?? tool.block!
      const prefix = tool.block && start > 0 && content[start - 1] !== '\n' ? '\n' : ''
      next = content.slice(0, start) + prefix + a + sel + b + content.slice(end)
      cursor = start + prefix.length + a.length + sel.length
    } else if (tool.prefix) {
      const lineStart = content.lastIndexOf('\n', start - 1) + 1
      const block = content.slice(lineStart, end)
      const prefixed = block.split('\n').map((l, i) => (tool.prefix === '1. ' ? `${i + 1}. ` : tool.prefix) + l).join('\n')
      next = content.slice(0, lineStart) + prefixed + content.slice(end)
      cursor = lineStart + prefixed.length
    }
    setContent(next.slice(0, LIMITS.post.content.max))
    requestAnimationFrame(() => {
      taRef.current?.focus()
      taRef.current?.setSelectionRange(cursor, cursor)
    })
  }

  const reset = () => {
    setTitle(post?.title ?? '')
    setContent(post?.content ?? '')
    setMode('write')
    if (!post) setOpen(false)
    onCancel?.()
  }

  const save = async () => {
    if (!canSave) return
    setSaving(true)
    try {
      const data = { title: title.trim(), content: content.trim() }
      const saved = post ? await postsApi.update(post.id, data) : await postsApi.create(data)
      onSaved(saved)
      toast('success', post ? 'Пост обновлён' : 'Пост опубликован', post ? undefined : 'Он уже на вашей стене')
      if (!post) {
        setTitle('')
        setContent('')
        setOpen(false)
      }
    } catch (e) {
      toast('error', 'Не удалось сохранить пост', errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const footer = (
    <div className="flex items-center gap-2.5 border-t border-line-subtle py-2.5 pr-3 pl-4">
      <span className="flex-1 truncate text-caption text-fg-faint">
        <span className="text-accent-magenta">Markdown</span> · Ctrl+Enter — опубликовать
      </span>
      <span className="font-mono text-caption text-fg-faint">
        {content.length} / {LIMITS.post.content.max}
      </span>
      {open && <Button variant="ghost" size="sm" onClick={reset}>Отмена</Button>}
      <Button size="sm" icon="send" disabled={!canSave} loading={saving} onClick={save}>
        {post ? 'Сохранить' : 'Опубликовать'}
      </Button>
    </div>
  )

  if (!open)
    return (
      <div className="overflow-hidden rounded-card border border-line-subtle bg-bg-surface">
        <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
          <UserAvatar user={me} size="md" />
          <span className="text-body-lg text-fg-faint">Что нового? Поддерживается Markdown…</span>
        </button>
        {footer}
      </div>
    )

  const titleInput = (
    <input
      ref={titleRef}
      value={title}
      onChange={(e) => setTitle(e.target.value)}
      maxLength={LIMITS.post.title.max}
      placeholder="Заголовок поста"
      className="w-full bg-transparent pb-2 text-h3 font-semibold text-fg-default outline-none placeholder:text-fg-faint"
    />
  )
  const preview = (
    <div className="flex min-w-0 flex-1 flex-col gap-3 px-[18px] py-3.5">
      <h2 className="text-h2 font-semibold text-fg-default">{title || <span className="text-fg-faint">Без заголовка</span>}</h2>
      {content.trim() ? <Markdown source={content} /> : <p className="text-body text-fg-faint">Здесь появится предпросмотр.</p>}
    </div>
  )

  return (
    <div className="overflow-hidden rounded-card border border-accent-blue/45 bg-bg-surface shadow-[0_0_0_3px_rgb(122_162_247/0.08)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle px-2.5 py-2">
        <Segmented items={[{ value: 'write', label: 'Редактор' }, { value: 'preview', label: 'Превью' }]} value={mode === 'preview' ? 'preview' : 'write'} onChange={(v) => setMode(v)} />
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5">
            {TOOLS.map((t, i) => (t === '|' ? <span key={i} className="mx-1 h-[18px] w-px bg-line-default" /> : <IconButton key={i} icon={t.icon} size="sm" label={t.label} onClick={() => apply(t)} />))}
          </div>
          <span className="h-[18px] w-px bg-line-default" />
          <IconButton icon="columns-2" size="sm" variant={mode === 'split' ? 'active' : 'ghost'} label="Редактор и превью рядом" onClick={() => setMode(mode === 'split' ? 'write' : 'split')} />
        </div>
      </div>
      {mode === 'write' && (
        <div className="flex flex-col px-4 py-3.5">
          {titleInput}
          <SourceArea value={content} onChange={setContent} taRef={taRef} onSubmit={save} />
        </div>
      )}
      {mode === 'preview' && preview}
      {mode === 'split' && (
        <div className="flex">
          <div className="flex min-w-0 flex-1 flex-col border-r border-line-default bg-bg-deep px-4 py-3.5">
            {titleInput}
            <SourceArea value={content} onChange={setContent} taRef={taRef} onSubmit={save} dense />
          </div>
          {preview}
        </div>
      )}
      {footer}
    </div>
  )
}
