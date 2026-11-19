import { forwardRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/shared/lib'
import { Icon, type IconName } from './Icon'

interface FieldShellProps {
  label?: string
  hint?: string
  error?: string | null
  children: ReactNode
  className?: string
}

/** Подпись + поле + подсказка/ошибка (Figma: Input) */
export function FieldShell({ label, hint, error, children, className }: FieldShellProps) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {label && <span className="text-label font-medium text-fg-secondary">{label}</span>}
      {children}
      {(error || hint) && (
        <span className={cn('flex items-center gap-1.5 text-caption', error ? 'text-accent-red' : 'text-fg-muted')}>
          {error && <Icon name="circle-alert" size={14} />}
          {error || hint}
        </span>
      )}
    </label>
  )
}

export const fieldBox = (error?: string | null, disabled?: boolean) =>
  cn(
    'flex w-full items-center gap-2 rounded-control border bg-bg-deep px-3 transition-[border,box-shadow] duration-150',
    'focus-within:border-accent-blue focus-within:shadow-ring-focus',
    error ? 'border-accent-red shadow-ring-error focus-within:border-accent-red focus-within:shadow-ring-error' : 'border-line-default',
    disabled && 'border-line-subtle bg-bg-base text-fg-disabled',
  )

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string
  hint?: string
  error?: string | null
  leftIcon?: IconName
  right?: ReactNode
  mono?: boolean
  containerClassName?: string
}

/** Текстовое поле h-10. type="password" автоматически получает кнопку «показать» */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, leftIcon, right, mono, className, containerClassName, type, disabled, ...rest },
  ref,
) {
  const [shown, setShown] = useState(false)
  const isPassword = type === 'password'
  return (
    <FieldShell label={label} hint={hint} error={error} className={containerClassName}>
      <span className={cn(fieldBox(error, disabled), 'h-10')}>
        {leftIcon && <Icon name={leftIcon} size={18} className="text-fg-faint" />}
        <input
          ref={ref}
          type={isPassword && shown ? 'text' : type}
          disabled={disabled}
          className={cn(
            'h-full min-w-0 flex-1 bg-transparent text-body text-fg-default outline-none placeholder:text-fg-faint',
            mono && 'font-mono text-mono',
            className,
          )}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShown((v) => !v)}
            className="text-fg-muted hover:text-fg-default"
            aria-label={shown ? 'Скрыть пароль' : 'Показать пароль'}
          >
            <Icon name={shown ? 'eye-off' : 'eye'} size={18} />
          </button>
        )}
        {right}
      </span>
    </FieldShell>
  )
})

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  hint?: string
  error?: string | null
  /** Показывать счётчик «n / maxLength» */
  counter?: boolean
}

/** Многострочное поле со счётчиком (Figma: Textarea) */
export function Textarea({ label, hint, error, counter, className, value, maxLength, ...rest }: TextareaProps) {
  const length = typeof value === 'string' ? value.length : 0
  return (
    <FieldShell label={label} hint={hint} error={error}>
      <span className={cn(fieldBox(error), 'flex-col items-stretch gap-2 px-3 py-2.5')}>
        <textarea
          value={value}
          maxLength={maxLength}
          className={cn('min-h-20 w-full resize-y bg-transparent text-body text-fg-default outline-none placeholder:text-fg-faint', className)}
          {...rest}
        />
        {counter && maxLength && (
          <span className="self-end font-mono text-caption text-fg-faint">
            {length} / {maxLength}
          </span>
        )}
      </span>
    </FieldShell>
  )
}

/** Чекбокс 18px (Figma: Checkbox) */
export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-body text-fg-secondary select-none">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={cn(
          'flex size-[18px] items-center justify-center rounded-[5px] peer-focus-visible:shadow-ring-focus',
          checked ? 'bg-accent-blue text-fg-on-accent' : 'border-[1.5px] border-line-strong bg-bg-deep',
        )}
      >
        {checked && <Icon name="check" size={14} />}
      </span>
      {label}
    </label>
  )
}

/** Радио 18px (Figma: Radio) */
export function RadioDot({ selected }: { selected: boolean }) {
  return (
    <span
      className={cn(
        'flex size-[18px] shrink-0 items-center justify-center rounded-full bg-bg-deep',
        selected ? 'border-2 border-accent-blue' : 'border-[1.5px] border-line-strong',
      )}
    >
      {selected && <span className="size-2 rounded-full bg-accent-blue" />}
    </span>
  )
}
