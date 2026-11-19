import { cn } from '@/shared/lib'

const SIZES = { sm: 16, md: 24, lg: 40 } as const

/** Спиннер: трек + голова с градиентом cyan→magenta (Figma: Spinner) */
export function Spinner({ size = 'md', className }: { size?: keyof typeof SIZES; className?: string }) {
  const s = SIZES[size]
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" className={cn('shrink-0 animate-spin [animation-duration:0.8s]', className)} aria-label="Загрузка">
      <defs>
        <linearGradient id="cv-spin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7dcfff" />
          <stop offset="1" stopColor="#bb9af7" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10.3" fill="none" stroke="#3b4261" strokeWidth="2.6" />
      <path d="M12 1.7 A10.3 10.3 0 0 1 20.9 17.15" fill="none" stroke="url(#cv-spin)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

/** Блок-заглушка со «шиммером» */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-shimmer rounded-md bg-[linear-gradient(90deg,#24283b_25%,#292e42_50%,#24283b_75%)] bg-size-[200%_100%]',
        className,
      )}
    />
  )
}
