import { useState } from 'react'
import { authApi, isApiError, LIMITS, type UserRegister } from '@/shared/api'
import { useSession } from '@/entities/session'
import { errorText, navigate } from '@/shared/lib'

/** Вход: login → me → в ленту */
export function useLogin() {
  const { refresh } = useSession()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (login: string, password: string) => {
    if (!login.trim() || !password) return setError('Введите логин и пароль')
    setLoading(true)
    setError(null)
    try {
      await authApi.login({ login: login.trim(), password })
      const me = await refresh()
      if (me) navigate('/', { replace: true })
    } catch (e) {
      setError(isApiError(e, 403) ? 'Неверный логин или пароль' : errorText(e))
    } finally {
      setLoading(false)
    }
  }
  return { submit, loading, error }
}

export type RegisterErrors = Partial<Record<keyof UserRegister | 'form', string>>

export function validateRegister(d: UserRegister): RegisterErrors {
  const e: RegisterErrors = {}
  const U = LIMITS.user
  if (!/^\S+@\S+\.\S+$/.test(d.email)) e.email = 'Некорректный email'
  if (d.username.length < U.username.min || d.username.length > U.username.max) e.username = `${U.username.min}–${U.username.max} символа`
  else if (!U.username.pattern.test(d.username)) e.username = 'Латиница, цифры, «.» и «_»'
  if (d.display_name.trim().length < U.displayName.min) e.display_name = `Минимум ${U.displayName.min} символа`
  if (d.password.length < U.password.min) e.password = `Минимум ${U.password.min} символов`
  if (d.password2 !== d.password) e.password2 = 'Пароли не совпадают'
  return e
}

/** Регистрация → сразу вход */
export function useRegister() {
  const { refresh } = useSession()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<RegisterErrors>({})
  const submit = async (data: UserRegister) => {
    const v = validateRegister(data)
    setErrors(v)
    if (Object.keys(v).length) return
    setLoading(true)
    try {
      await authApi.register({ ...data, display_name: data.display_name.trim() })
      await authApi.login({ login: data.username, password: data.password })
      const me = await refresh()
      if (me) navigate('/', { replace: true })
    } catch (e) {
      const msg = errorText(e)
      if (isApiError(e, 400) && /email/i.test(msg)) setErrors({ email: msg })
      else if (isApiError(e, 400) && /(имя|username|логин)/i.test(msg)) setErrors({ username: msg })
      else setErrors({ form: msg })
    } finally {
      setLoading(false)
    }
  }
  return { submit, loading, errors }
}

/** Выход: сервер удаляет куку, клиент сбрасывает сессию */
export function useLogout() {
  const { clear } = useSession()
  return async () => {
    try {
      await authApi.logout()
    } catch {
      // кука могла уже истечь — всё равно выходим
    }
    clear()
    navigate('/login', { replace: true })
  }
}
