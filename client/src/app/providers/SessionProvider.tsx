import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { isApiError, setUnauthorizedHandler, usersApi, type UserPublic } from '@/shared/api'
import { SessionContext, type SessionStatus } from '@/entities/session'
import { primeUser } from '@/entities/user'
import { resetRelations } from '@/entities/friendship'
import { chatActivity } from '@/entities/chat'

/** Сессия: при старте /user/me, 401 → гость. Глобальный обработчик 401 сбрасывает сессию */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('loading')
  const [user, setUserState] = useState<UserPublic | null>(null)

  const setUser = useCallback((u: UserPublic) => {
    primeUser(u)
    setUserState(u)
    setStatus('authorized')
  }, [])

  const clear = useCallback(() => {
    setUserState(null)
    setStatus('guest')
    resetRelations()
    chatActivity.reset()
  }, [])

  const refresh = useCallback(async () => {
    try {
      const me = await usersApi.me()
      setUser(me)
      return me
    } catch (e) {
      if (isApiError(e, 401)) clear()
      else setStatus((s) => (s === 'loading' ? 'guest' : s))
      return null
    }
  }, [setUser, clear])

  useEffect(() => {
    refresh()
    setUnauthorizedHandler(() => clear())
    return () => setUnauthorizedHandler(null)
  }, [refresh, clear])

  const value = useMemo(() => ({ status, user, refresh, setUser, clear }), [status, user, refresh, setUser, clear])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
