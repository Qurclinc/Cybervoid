import { useEffect, useState } from 'react'
import { isFullProfile, usersApi, type UUID, type UserProfile } from '@/shared/api'

/**
 * Кэш профилей по id. Многие ответы API содержат только id (друзья, участники, авторы постов),
 * поэтому профили подтягиваются по одному и переиспользуются.
 *
 * Важно: поиск (/user/list) возвращает краткие профили UserPublicShort без поля role,
 * поэтому `resolved` отдельно хранит id, для которых уже выполнен полный запрос /user/{id}
 * (или загружен полный профиль). Это предотвращает ложное срабатывание isFullProfile === false.
 */
const cache = new Map<UUID, UserProfile>()
const resolved = new Set<UUID>()
const pending = new Map<UUID, Promise<UserProfile | null>>()
const listeners = new Set<() => void>()

export function primeUser(user: UserProfile) {
  const prev = cache.get(user.id)
  if (prev && isFullProfile(prev) && !isFullProfile(user)) {
    // Не затираем уже загруженный полный профиль кратким объектом из поиска
    cache.set(user.id, { ...prev, ...user })
  } else {
    cache.set(user.id, { ...prev, ...user })
  }
  if (isFullProfile(user)) resolved.add(user.id)
  listeners.forEach((l) => l())
}

export function invalidateUser(id: UUID) {
  cache.delete(id)
  resolved.delete(id)
  pending.delete(id)
}

export function isUserResolved(id: UUID | null | undefined): boolean {
  return !!id && resolved.has(id)
}

export function getUser(id: UUID): Promise<UserProfile | null> {
  if (resolved.has(id)) {
    const hit = cache.get(id)
    if (hit) return Promise.resolve(hit)
  }
  let p = pending.get(id)
  if (!p) {
    p = usersApi
      .getById(id)
      .then((u) => {
        cache.set(id, u)
        resolved.add(id)
        listeners.forEach((l) => l())
        return u
      })
      .catch(() => null)
      .finally(() => pending.delete(id))
    pending.set(id, p)
  }
  return p
}

/** Профиль по id (null — удалённый аккаунт или id = null, undefined — грузится) */
export function useUser(id: UUID | null | undefined): UserProfile | null | undefined {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  }, [])
  const [missing, setMissing] = useState<UUID | null>(null)
  useEffect(() => {
    if (!id || resolved.has(id)) return
    let alive = true
    getUser(id).then((u) => {
      if (alive && !u) setMissing(id)
    })
    return () => {
      alive = false
    }
  }, [id])
  if (!id) return null
  if (missing === id) return null
  return cache.get(id)
}

export const DELETED_NAME = 'Удалённый аккаунт'
