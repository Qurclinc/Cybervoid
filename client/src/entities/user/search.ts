import { useEffect, useState } from 'react'
import { LIMITS, PAGE_SIZE, usersApi, type UserPublicShort } from '@/shared/api'
import { primeUser } from './model'
import { errorText, useDebounce } from '@/shared/lib'

/** Поиск людей с debounce и постраничной подгрузкой (по 10) */
export function useUserSearch(query: string) {
  const q = useDebounce(query.trim().slice(0, LIMITS.user.searchQuery.max), 300)
  const [items, setItems] = useState<UserPublicShort[]>([])
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    usersApi
      .list({ search_query: q || undefined, page }, { signal: controller.signal })
      .then((res) => {
        res.forEach(primeUser)
        setItems((prev) => (page === 0 ? res : [...prev, ...res.filter((u) => !prev.some((p) => p.id === u.id))]))
        setHasMore(res.length >= PAGE_SIZE.users)
        setLoading(false)
      })
      .catch((e) => {
        if (controller.signal.aborted) return
        setError(errorText(e))
        setLoading(false)
      })
    return () => controller.abort()
  }, [q, page])

  // новый запрос — с первой страницы
  const [prevQ, setPrevQ] = useState(q)
  if (prevQ !== q) {
    setPrevQ(q)
    setPage(0)
  }

  return { items, loading, error, hasMore, query: q, loadMore: () => setPage((p) => p + 1) }
}
