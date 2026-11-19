import { useEffect, useState } from 'react'
import { usersApi, type UUID, type UserProfile } from '@/shared/api'

/**
 * Кэш профилей по id. Многие ответы API содержат только id (друзья, участники, авторы постов),
 * поэтому профили подтягиваются по одному и переиспользуются.
 */
const cache = new Map<UUID, UserProfile>()
const pending = new Map<UUID, Promise<UserProfile | null>>()
const listeners = new Set<() => void>()

export function primeUser(user: UserProfile) {
  cache.set(user.id, { ...cache.get(user.id), ...user })
  listeners.forEach((l) => l())
}

export function invalidateUser(id: UUID) {
  cache.delete(id)
  pending.delete(id)
}

export function getUser(id: UUID): Promise<UserProfile | null> {
  const hit = cache.get(id)
  if (hit) return Promise.resolve(hit)
  let p = pending.get(id)
  if (!p) {
    p = usersApi
      .getById(id)
      .then((u) => {
        cache.set(id, u)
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
    if (!id || cache.has(id)) return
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
