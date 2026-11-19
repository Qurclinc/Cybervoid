import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn, useDismiss } from '@/shared/lib'
import { IconButton } from './Button'
import { Icon, type IconName } from './Icon'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
  footer?: ReactNode
  width?: number
  className?: string
}

/** Модальное окно: затемнение bg-void/70 + blur, карточка bg-elevated r-20 (Figma: Modal) */
export function Modal({ open, onClose, title, children, footer, width = 480, className }: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 pt-[10vh]">
      <div className="fixed inset-0 bg-bg-void/70 backdrop-blur-sm" onMouseDown={onClose} />
      <div
        role="dialog"
        aria-modal
        style={{ width }}
        className={cn('relative max-w-full animate-fade-in overflow-hidden rounded-modal border border-line-default bg-bg-elevated shadow-[0_24px_64px_rgb(0_0_0/0.55)]', className)}
      >
        {title && (
          <div className="flex items-center justify-between gap-3 pt-[18px] pr-4 pb-3.5 pl-5">
            <h2 className="text-h2 font-semibold text-fg-default">{title}</h2>
            <IconButton icon="x" size="sm" label="Закрыть" onClick={onClose} />
          </div>
        )}
        <div className={cn('flex flex-col gap-4 px-5 pb-4', !title && 'pt-6')}>{children}</div>
        {footer && <div className="flex items-center gap-2.5 border-t border-line-subtle bg-bg-surface px-5 py-3.5">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

interface ConfirmProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  title: string
  text?: ReactNode
  confirmLabel: string
  icon?: IconName
  danger?: boolean
}

/** Подтверждение опасного действия (Figma: Modal / Confirm) */
export function ConfirmDialog({ open, onClose, onConfirm, title, text, confirmLabel, icon = 'circle-alert', danger = true }: ConfirmProps) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await onConfirm()
      onClose()
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} width={400}>
      <span className={cn('flex size-12 items-center justify-center rounded-[14px]', danger ? 'bg-accent-red/12 text-accent-red' : 'bg-accent-blue/12 text-accent-blue')}>
        <Icon name={icon} size={24} />
      </span>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-h2 font-semibold">{title}</h2>
        {text && <p className="text-body text-fg-muted">{text}</p>}
      </div>
      <div className="flex justify-end gap-2.5 pt-2 pb-2">
        <ButtonLike onClick={onClose}>Отмена</ButtonLike>
        <button
          type="button"
          disabled={busy}
          onClick={run}
          className={cn(
            'inline-flex h-10 items-center gap-2 rounded-control px-4 text-body font-medium',
            danger ? 'border border-accent-red/35 bg-accent-red/12 text-accent-red hover:bg-accent-red/22' : 'bg-accent-blue text-fg-on-accent',
          )}
        >
          <Icon name={busy ? 'loader-circle' : icon} size={18} className={busy ? 'animate-spin' : undefined} />
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

function ButtonLike({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="h-10 rounded-control border border-line-strong bg-bg-elevated px-4 text-body font-medium hover:bg-bg-highlight">
      {children}
    </button>
  )
}

export interface MenuItem {
  label: string
  icon: IconName
  onClick: () => void
  danger?: boolean
  hidden?: boolean
}
export type MenuEntry = MenuItem | '-' | { title: string }

interface DropdownProps {
  items: MenuEntry[]
  /** Кнопка-триггер получает toggle */
  trigger: (toggle: () => void, open: boolean) => ReactNode
  align?: 'left' | 'right'
  className?: string
}

/** Выпадающее меню (Figma: DropdownMenu + MenuItem) */
export function Dropdown({ items, trigger, align = 'right', className }: DropdownProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = () => setOpen(false)
  useDismiss(open, close, ref)
  const visible = items.filter((i) => typeof i === 'string' || !('label' in i) || !i.hidden)
  return (
    <div ref={ref} className={cn('relative', className)}>
      {trigger(() => setOpen((v) => !v), open)}
      {open && (
        <div
          className={cn(
            'absolute top-full z-40 mt-1 flex w-60 animate-fade-in flex-col gap-0.5 rounded-xl border border-line-default bg-bg-elevated p-1.5 shadow-popover',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {visible.map((item, i) =>
            item === '-' ? (
              <span key={i} className="my-1 h-px bg-line-default" />
            ) : 'title' in item ? (
              <span key={i} className="cv-overline px-2.5 pt-1 pb-0.5">{item.title}</span>
            ) : (
              <button
                key={i}
                type="button"
                onClick={() => {
                  close()
                  item.onClick()
                }}
                className={cn(
                  'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-left text-body',
                  item.danger ? 'text-accent-red hover:bg-accent-red/10' : 'text-fg-secondary hover:bg-bg-highlight hover:text-fg-default',
                )}
              >
                <Icon name={item.icon} size={16} className={item.danger ? undefined : 'text-fg-muted'} />
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

/** Подсказка при наведении (Figma: Tooltip) */
export function Tooltip({ text, children, className }: { text: string; children: ReactNode; className?: string }) {
  return (
    <span className={cn('group/tip relative inline-flex', className)}>
      {children}
      <span className="pointer-events-none absolute top-full left-1/2 z-40 mt-2 hidden -translate-x-1/2 rounded-lg border border-line-strong bg-bg-void px-2.5 py-1.5 text-caption whitespace-nowrap text-fg-secondary shadow-[0_6px_16px_rgb(0_0_0/0.5)] group-hover/tip:block">
        {text}
      </span>
    </span>
  )
}
