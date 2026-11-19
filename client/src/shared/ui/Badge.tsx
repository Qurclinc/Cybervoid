import type { ReactNode } from 'react'
import { cn } from '@/shared/lib'
import { Icon, type IconName } from './Icon'

const TONES = {
  neutral: 'bg-bg-highlight text-fg-muted',
  blue: 'bg-accent-blue/14 text-accent-blue border border-accent-blue/25',
  magenta: 'bg-accent-magenta/14 text-accent-magenta border border-accent-magenta/25',
  cyan: 'bg-accent-cyan/14 text-accent-cyan border border-accent-cyan/25',
  green: 'bg-accent-green/14 text-accent-green border border-accent-green/25',
  yellow: 'bg-accent-yellow/14 text-accent-yellow border border-accent-yellow/25',
  red: 'bg-accent-red/14 text-accent-red border border-accent-red/25',
  orange: 'bg-accent-orange/14 text-accent-orange border border-accent-orange/25',
} as const
export type BadgeTone = keyof typeof TONES

/** Бейдж h-[22px] (Figma: Badge) */
export function Badge({ tone = 'neutral', icon, children, className }: { tone?: BadgeTone; icon?: IconName; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-[22px] shrink-0 items-center gap-1 rounded-md px-2 text-caption font-medium', TONES[tone], className)}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  )
}

/** Счётчик-пилюля (Figma: CountBadge) */
export function CountBadge({ count, tone = 'blue', className }: { count: number | string; tone?: 'blue' | 'red' | 'muted'; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold',
        tone === 'blue' && 'bg-accent-blue text-fg-on-accent',
        tone === 'red' && 'bg-accent-red text-fg-on-accent',
        tone === 'muted' && 'bg-bg-highlight text-fg-secondary',
        className,
      )}
    >
      {count}
    </span>
  )
}

/** Подпись-оверлайн «// друзья в сети» */
export function Overline({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('cv-overline', className)}>{children}</span>
}
