import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/shared/lib'
import { IconButton } from './Button'
import { Icon } from './Icon'

type Tone = 'success' | 'error' | 'info'
interface ToastItem {
  id: number
  tone: Tone
  title: string
  description?: string
}
type ToastFn = (tone: Tone, title: string, description?: string) => void

const ToastContext = createContext<ToastFn>(() => {})

const TONE = {
  success: { icon: 'circle-check', cls: 'bg-accent-green/14 text-accent-green' },
  error: { icon: 'circle-alert', cls: 'bg-accent-red/14 text-accent-red' },
  info: { icon: 'info', cls: 'bg-accent-blue/14 text-accent-blue' },
} as const

let seq = 0

/** Тосты справа снизу, автоскрытие 4 с (Figma: Toast) */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const remove = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), [])
  const push = useCallback<ToastFn>(
    (tone, title, description) => {
      const id = ++seq
      setItems((list) => [...list.slice(-3), { id, tone, title, description }])
      setTimeout(() => remove(id), 4000)
    },
    [remove],
  )
  const value = useMemo(() => push, [push])
  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className="fixed right-4 bottom-4 z-[60] flex w-[380px] max-w-[calc(100vw-32px)] flex-col gap-2">
          {items.map((t) => (
            <div key={t.id} className="flex animate-fade-in items-start gap-3 rounded-xl border border-line-default bg-bg-elevated py-3 pr-3 pl-3.5 shadow-toast">
              <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-lg', TONE[t.tone].cls)}>
                <Icon name={TONE[t.tone].icon} size={16} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-body font-medium text-fg-default">{t.title}</span>
                {t.description && <span className="text-caption text-fg-muted">{t.description}</span>}
              </div>
              <IconButton icon="x" size="sm" label="Закрыть" onClick={() => remove(t.id)} />
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}

/** toast('success', 'Пост опубликован') */
export function useToast(): ToastFn {
  return useContext(ToastContext)
}
