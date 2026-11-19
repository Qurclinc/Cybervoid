import { cn } from '@/shared/lib'

/** Знак Cybervoid: разорванное кольцо «C» (пустота) + пиксель-курсор в разрыве (Figma: brand/mark) */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={cn('shrink-0', className)} aria-label="Cybervoid">
      <defs>
        <linearGradient id="cv-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#24283b" />
          <stop offset="1" stopColor="#16161e" />
        </linearGradient>
        <linearGradient id="cv-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7dcfff" />
          <stop offset="0.45" stopColor="#7aa2f7" />
          <stop offset="1" stopColor="#bb9af7" />
        </linearGradient>
        <filter id="cv-glow" x="-1" y="-1" width="3" height="3">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>
      <rect x="0.5" y="0.5" width="63" height="63" rx="16" fill="url(#cv-tile)" stroke="#3b4261" strokeOpacity="0.6" />
      {/* кольцо 38°..322°, внешний r=20, внутренний 11.6 */}
      <path
        d="M47.76 44.31 A20 20 0 1 1 47.76 19.69 L41.14 24.86 A11.6 11.6 0 1 0 41.14 39.14 Z"
        fill="url(#cv-ring)"
      />
      <circle cx="32" cy="32" r="4.5" fill="#0f0f17" stroke="#bb9af7" strokeOpacity="0.5" />
      <rect x="44" y="28" width="8" height="8" rx="1.5" fill="#7dcfff" filter="url(#cv-glow)" opacity="0.7" />
      <rect x="44" y="28" width="8" height="8" rx="1.5" fill="#7dcfff" />
      <rect x="55" y="19" width="4" height="4" rx="1" fill="#7dcfff" opacity="0.55" />
      <rect x="56" y="41" width="3" height="3" rx="0.75" fill="#bb9af7" opacity="0.45" />
    </svg>
  )
}

/** Логотип: знак + wordmark «cybervoid_» с мигающим курсором (Figma: brand/lockup) */
export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={size} />
      <Wordmark />
    </span>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-mono text-h2 font-bold tracking-[-0.02em]', className)}>
      <span className="text-fg-default">cyber</span>
      <span className="text-accent-magenta">void</span>
      <span className="animate-blink text-accent-cyan">_</span>
    </span>
  )
}
