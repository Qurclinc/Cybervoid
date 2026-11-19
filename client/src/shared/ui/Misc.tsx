import type { ReactNode } from 'react'
import { cn } from '@/shared/lib'
import { Icon, type IconName } from './Icon'

const TONE_BG = {
  neutral: 'bg-bg-highlight text-fg-muted',
  blue: 'bg-accent-blue/12 text-accent-blue',
  magenta: 'bg-accent-magenta/12 text-accent-magenta',
  red: 'bg-accent-red/12 text-accent-red',
  green: 'bg-accent-green/12 text-accent-green',
} as const

interface EmptyStateProps {
  icon: IconName
  title: string
  text?: ReactNode
  tone?: keyof typeof TONE_BG
  action?: ReactNode
  /** Без рамки и фона карточки */
  bare?: boolean
  className?: string
}

/** Пустое состояние / ошибка (Figma: EmptyState) */
export function EmptyState({ icon, title, text, tone = 'neutral', action, bare, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-8 py-12 text-center', !bare && 'rounded-card border border-line-subtle bg-bg-surface', className)}>
      <span className={cn('flex size-14 items-center justify-center rounded-2xl', TONE_BG[tone])}>
        <Icon name={icon} size={26} />
      </span>
      <h3 className="text-h3 font-semibold text-fg-default">{title}</h3>
      {text && <p className="max-w-[420px] text-body text-fg-muted">{text}</p>}
      {action}
    </div>
  )
}

/** Карточка bg-surface r-16 (Figma: Card) с заголовком-оверлайном */
export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('flex flex-col gap-3 rounded-card border border-line-subtle bg-bg-surface p-4', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between">
          {title && <span className="cv-overline">{title}</span>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

/** Заголовок страницы (Figma: PageHeader) */
export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 py-1">
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 font-semibold text-fg-default">{title}</h1>
        {subtitle && <p className="text-body text-fg-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

/** Плашка-уведомление (инфо, ошибка формы) */
export function Notice({ tone = 'info', icon, children, className }: { tone?: 'info' | 'error' | 'warning'; icon?: IconName; children: ReactNode; className?: string }) {
  const cls = {
    info: 'bg-bg-deep border-line-subtle text-fg-muted',
    error: 'bg-accent-red/10 border-accent-red/35 text-accent-red',
    warning: 'bg-accent-yellow/10 border-accent-yellow/35 text-accent-yellow',
  }[tone]
  const ic = icon ?? (tone === 'info' ? 'info' : 'circle-alert')
  return (
    <div className={cn('flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-caption', cls, className)}>
      <Icon name={ic} size={16} className={cn('mt-px', tone === 'info' && 'text-accent-cyan')} />
      <div className="flex-1">{children}</div>
    </div>
  )
}
