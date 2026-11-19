import { useState } from 'react'
import { cn, initials, toneGradient } from '@/shared/lib'

const SIZES = {
  xs: { box: 'size-6', text: 'text-[9px]', dot: 'size-2 border-2' },
  sm: { box: 'size-8', text: 'text-[12px]', dot: 'size-2.5 border-2' },
  md: { box: 'size-10', text: 'text-[15px]', dot: 'size-3 border-2' },
  lg: { box: 'size-14', text: 'text-[20px]', dot: 'size-3.5 border-[3px]' },
  xl: { box: 'size-28', text: 'text-[40px]', dot: 'size-5 border-[3px]' },
} as const
export type AvatarSize = keyof typeof SIZES

interface AvatarProps {
  src?: string | null
  name: string
  /** Сид цвета (обычно user.id), чтобы тон был стабильным */
  seed?: string
  size?: AvatarSize
  online?: boolean
  /** Групповой чат — скруглённый квадрат вместо круга */
  square?: boolean
  className?: string
}

/** Аватар: картинка или градиент TokyoNight + инициалы (Figma: Avatar / GroupAvatar) */
export function Avatar({ src, name, seed, size = 'md', online, square, className }: AvatarProps) {
  const [broken, setBroken] = useState(false)
  const s = SIZES[size]
  const showImg = src && !broken
  return (
    <span className={cn('relative inline-flex shrink-0', s.box, className)}>
      <span
        className={cn('flex size-full items-center justify-center overflow-hidden font-semibold text-fg-on-accent', s.text, square ? 'rounded-[30%]' : 'rounded-full')}
        style={showImg ? undefined : { backgroundImage: toneGradient(seed ?? name) }}
      >
        {showImg ? (
          <img src={src} alt={name} className="size-full object-cover" onError={() => setBroken(true)} />
        ) : (
          initials(name)
        )}
      </span>
      {online && <span className={cn('absolute right-0 bottom-0 rounded-full border-bg-base bg-accent-green', s.dot)} />}
    </span>
  )
}
