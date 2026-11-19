import { cn } from '@/shared/lib'

interface SegmentedProps<T extends string> {
  items: Array<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  className?: string
  /** Растянуть на всю ширину */
  block?: boolean
}

/** Сегментированный переключатель (Figma: SegmentedItem) */
export function Segmented<T extends string>({ items, value, onChange, className, block }: SegmentedProps<T>) {
  return (
    <div className={cn('inline-flex gap-0.5 rounded-control border border-line-subtle bg-bg-deep p-1', block && 'flex w-full', className)}>
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={cn(
              'h-8 rounded-lg px-3.5 text-label font-medium transition-colors',
              block && 'flex-1',
              active ? 'bg-bg-highlight text-fg-default shadow-[0_1px_2px_rgb(0_0_0/0.4)]' : 'text-fg-muted hover:text-fg-secondary',
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

interface TabsProps<T extends string> {
  items: Array<{ value: T; label: string; count?: number }>
  value: T
  onChange: (value: T) => void
}

/** Вкладки с подчёркиванием (Figma: TabItem) */
export function Tabs<T extends string>({ items, value, onChange }: TabsProps<T>) {
  return (
    <div className="flex w-full gap-6 border-b border-line-default">
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={cn(
              '-mb-px flex items-center gap-2 border-b-2 px-1 py-3 text-body font-medium transition-colors',
              active ? 'border-accent-blue text-fg-default' : 'border-transparent text-fg-muted hover:text-fg-secondary',
            )}
          >
            {item.label}
            {item.count !== undefined && <span className={cn('font-mono text-caption', active ? 'text-accent-blue' : 'text-fg-faint')}>{item.count}</span>}
          </button>
        )
      })}
    </div>
  )
}
