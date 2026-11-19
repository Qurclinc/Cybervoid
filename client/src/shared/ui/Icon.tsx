import { ICONS } from './icons'
import { cn } from '@/shared/lib'

export type IconName = keyof typeof ICONS

interface IconProps {
  name: IconName
  size?: number
  className?: string
  /** Заливка (например, активное сердечко лайка) */
  filled?: boolean
}

/** Иконка lucide: stroke = currentColor, толщина 2 при 24px (масштабируется как в lucide-react) */
export function Icon({ name, size = 20, className, filled }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn('shrink-0', className)}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  )
}
