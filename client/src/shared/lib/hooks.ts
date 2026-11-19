import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isAbortError } from '@/shared/api'

/** Значение с задержкой (поиск при вводе) */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

export interface AsyncState<T> {
  data: T | undefined
  error: unknown
  loading: boolean
  /** Перезапросить */
  reload: () => void
  /** Локально поправить данные (оптимистичные обновления) */
  setData: (updater: T | ((prev: T | undefined) => T)) => void
}

/**
 * Загрузка данных с отменой при размонтировании и смене зависимостей.
 * `loader` получает AbortSignal; ошибки отмены игнорируются.
 */
export function useAsync<T>(loader: (signal: AbortSignal) => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [data, setDataState] = useState<T>()
  const [error, setError] = useState<unknown>()
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)
  const loaderRef = useRef(loader)
  useLayoutEffect(() => {
    loaderRef.current = loader
  })

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    loaderRef
      .current(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setDataState(result)
      })
      .catch((e: unknown) => {
        if (!isAbortError(e) && !controller.signal.aborted) setError(e)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  const setData = useCallback((updater: T | ((prev: T | undefined) => T)) => {
    setDataState((prev) => (typeof updater === 'function' ? (updater as (p: T | undefined) => T)(prev) : updater))
  }, [])
  return { data, error, loading, reload, setData }
}

/** Закрытие по клику вне элемента и по Escape */
export function useDismiss(open: boolean, onClose: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose, ref])
}

/** Вызывает onReach, когда sentinel-элемент попадает в область видимости (бесконечная лента) */
export function useInfiniteScroll(onReach: () => void, enabled: boolean) {
  const ref = useRef<HTMLDivElement | null>(null)
  const cb = useRef(onReach)
  useLayoutEffect(() => {
    cb.current = onReach
  })
  useEffect(() => {
    const el = ref.current
    if (!el || !enabled) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) cb.current()
    }, { rootMargin: '400px' })
    io.observe(el)
    return () => io.disconnect()
  }, [enabled])
  return ref
}

/** Текст ошибки для показа пользователю */
export function errorText(e: unknown, fallback = 'Что-то пошло не так'): string {
  return e instanceof Error && e.message ? e.message : fallback
}
