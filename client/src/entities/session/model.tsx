import { createContext, useContext } from 'react'
import { Role, type UserPublic } from '@/shared/api'

export type SessionStatus = 'loading' | 'guest' | 'authorized'

export interface SessionValue {
  status: SessionStatus
  user: UserPublic | null
  /** Перезапросить /user/me (после входа) */
  refresh: () => Promise<UserPublic | null>
  /** Локально заменить данные пользователя (после правки профиля) */
  setUser: (user: UserPublic) => void
  /** Сбросить сессию на клиенте (после logout / удаления аккаунта / 401) */
  clear: () => void
}

export const SessionContext = createContext<SessionValue>({
  status: 'loading',
  user: null,
  refresh: async () => null,
  setUser: () => {},
  clear: () => {},
})

export function useSession(): SessionValue {
  return useContext(SessionContext)
}

/** Текущий пользователь на приватных страницах (гарантированно авторизован) */
export function useMe(): UserPublic {
  const { user } = useContext(SessionContext)
  if (!user) throw new Error('useMe вне авторизованной зоны')
  return user
}

/** Модератор / администратор системы */
export function isStaff(user: Pick<UserPublic, 'role'> | null | undefined): boolean {
  return !!user && user.role >= Role.ADMIN
}
