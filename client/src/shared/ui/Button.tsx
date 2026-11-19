import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/shared/lib'
import { Icon, type IconName } from './Icon'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-accent-blue text-fg-on-accent hover:shadow-glow-blue',
  secondary: 'bg-bg-elevated text-fg-default border border-line-strong hover:bg-bg-highlight',
  ghost: 'text-fg-secondary hover:bg-bg-highlight hover:text-fg-default',
  danger: 'bg-accent-red/12 text-accent-red border border-accent-red/35 hover:bg-accent-red/22',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  icon?: IconName
  loading?: boolean
  block?: boolean
  children?: ReactNode
}

/** Кнопка (Figma: Button). md — h-10, sm — h-8 */
export function Button({ variant = 'primary', size = 'md', icon, loading, block, disabled, className, children, ...rest }: ButtonProps) {
  const md = size === 'md'
  const isDisabled = disabled || loading
  return (
    <button
      type="button"
      disabled={isDisabled}
      className={cn(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium transition-[background,box-shadow,color] duration-150 select-none',
        md ? 'h-10 gap-2 rounded-control px-4 text-body' : 'h-8 gap-1.5 rounded-lg px-3 text-label',
        disabled && !loading
          ? cn('cursor-not-allowed text-fg-disabled', variant !== 'ghost' && 'bg-bg-highlight')
          : VARIANT[variant],
        loading && 'cursor-wait opacity-90',
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Icon name="loader-circle" size={md ? 18 : 16} className="animate-spin" />
      ) : (
        icon && <Icon name={icon} size={md ? 18 : 16} />
      )}
      {children}
    </button>
  )
}

const IB_VARIANT = {
  ghost: 'text-fg-muted hover:bg-bg-highlight hover:text-fg-default',
  secondary: 'bg-bg-elevated border border-line-strong text-fg-secondary hover:bg-bg-highlight',
  primary: 'bg-accent-blue text-fg-on-accent hover:shadow-glow-blue',
  active: 'bg-accent-blue/16 text-accent-blue',
} as const

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName
  variant?: keyof typeof IB_VARIANT
  size?: 'md' | 'sm'
  label: string
}

/** Кнопка-иконка (Figma: IconButton). md — 36px, sm — 28px */
export function IconButton({ icon, variant = 'ghost', size = 'md', label, className, disabled, ...rest }: IconButtonProps) {
  const md = size === 'md'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      className={cn(
        'inline-flex shrink-0 items-center justify-center transition-colors duration-150',
        md ? 'size-9 rounded-control' : 'size-7 rounded-lg',
        disabled ? 'cursor-not-allowed text-fg-disabled' : IB_VARIANT[variant],
        className,
      )}
      {...rest}
    >
      <Icon name={icon} size={md ? 20 : 16} />
    </button>
  )
}
