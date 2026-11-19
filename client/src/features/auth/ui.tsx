import { useState, type FormEvent } from 'react'
import { Button, Checkbox, Input, LogoMark, Notice } from '@/shared/ui'
import { Link } from '@/shared/lib'
import { useLogin, useRegister } from './model'

function AuthHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex flex-col items-center gap-3.5 text-center">
      <LogoMark size={56} />
      <div className="flex flex-col gap-1">
        <h1 className="text-h1 font-semibold">{title}</h1>
        <p className="font-mono text-caption text-fg-muted">{sub}</p>
      </div>
    </div>
  )
}

function Divider({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-line-default" />
      <span className="font-mono text-caption text-fg-faint">{text}</span>
      <span className="h-px flex-1 bg-line-default" />
    </div>
  )
}

/** Форма входа (Figma: Вход / Login overlay) */
export function LoginForm() {
  const { submit, loading, error } = useLogin()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit(login, password)
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <AuthHeader title="Вход в Cybervoid" sub="// с возвращением в пустоту" />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-col gap-3.5">
        <Input label="Email или имя пользователя" leftIcon="at-sign" value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoFocus error={error ? ' ' : undefined} />
        <Input label="Пароль" leftIcon="lock" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" error={error ? ' ' : undefined} />
      </div>
      <Checkbox checked={remember} onChange={setRemember} label="Не выходить из аккаунта" />
      <Button type="submit" block loading={loading}>
        {loading ? 'Входим…' : 'Войти'}
      </Button>
      <Divider text="нет аккаунта?" />
      <Link to="/register" className="inline-flex h-10 items-center justify-center rounded-control border border-line-strong bg-bg-elevated text-body font-medium hover:bg-bg-highlight">
        Создать аккаунт
      </Link>
    </form>
  )
}

/** Форма регистрации (Figma: Регистрация / Register overlay) */
export function RegisterForm() {
  const { submit, loading, errors } = useRegister()
  const [d, setD] = useState({ email: '', username: '', display_name: '', password: '', password2: '' })
  const set = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement>) => setD((v) => ({ ...v, [k]: e.target.value }))
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit(d)
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <AuthHeader title="Регистрация" sub="// создайте свой угол в пустоте" />
      {errors.form && <Notice tone="error">{errors.form}</Notice>}
      <div className="flex flex-col gap-3">
        <Input label="Email" leftIcon="mail" type="email" value={d.email} onChange={set('email')} error={errors.email} autoComplete="email" autoFocus />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Имя пользователя" leftIcon="at-sign" mono value={d.username} onChange={set('username')} error={errors.username} autoComplete="username" maxLength={32} />
          <Input label="Отображаемое имя" value={d.display_name} onChange={set('display_name')} error={errors.display_name} maxLength={64} />
        </div>
        <Input label="Пароль" leftIcon="lock" type="password" value={d.password} onChange={set('password')} error={errors.password} hint="Минимум 8 символов" autoComplete="new-password" />
        <Input label="Повторите пароль" leftIcon="lock" type="password" value={d.password2} onChange={set('password2')} error={errors.password2} placeholder="Ещё раз пароль" autoComplete="new-password" />
      </div>
      <Button type="submit" block icon="sparkles" loading={loading}>
        Создать аккаунт
      </Button>
      <p className="flex justify-center gap-1.5 text-body text-fg-muted">
        Уже есть аккаунт?
        <Link to="/login" className="font-medium text-accent-blue hover:underline">Войти</Link>
      </p>
    </form>
  )
}
