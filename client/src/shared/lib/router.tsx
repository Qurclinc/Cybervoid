/**
 * Мини-роутер на History API (без зависимостей): Link, NavLink-подобная проверка активности,
 * navigate(), useLocation(), сопоставление шаблонов вида /users/:userId.
 */
import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'

const EVENT = 'cv:navigate'

function subscribe(cb: () => void) {
  window.addEventListener('popstate', cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener('popstate', cb)
    window.removeEventListener(EVENT, cb)
  }
}

const getLocation = () => window.location.pathname + window.location.search

export function navigate(to: string, options: { replace?: boolean } = {}) {
  if (to === getLocation()) return
  if (options.replace) window.history.replaceState(null, '', to)
  else window.history.pushState(null, '', to)
  window.dispatchEvent(new Event(EVENT))
  window.scrollTo(0, 0)
}

/** Текущий путь и query */
export function useLocation(): { pathname: string; search: URLSearchParams } {
  const loc = useSyncExternalStore(subscribe, getLocation)
  const [pathname, query = ''] = loc.split('?')
  return { pathname, search: new URLSearchParams(query) }
}

/** Сопоставляет путь с шаблоном. Возвращает параметры или null */
export function matchPath(pattern: string, pathname: string): Record<string, string> | null {
  const p = pattern.split('/').filter(Boolean)
  const s = pathname.split('/').filter(Boolean)
  const params: Record<string, string> = {}
  for (let i = 0; i < Math.max(p.length, s.length); i++) {
    const seg = p[i]
    if (seg === undefined) return null
    if (seg.startsWith(':')) {
      const optional = seg.endsWith('?')
      const name = seg.slice(1, optional ? -1 : undefined)
      if (s[i] === undefined) {
        if (optional) continue
        return null
      }
      params[name] = decodeURIComponent(s[i])
    } else if (seg !== s[i]) return null
  }
  return params
}

/** Активен ли пункт навигации для текущего пути */
export function isActivePath(to: string, pathname: string, exact = false): boolean {
  if (exact || to === '/') return pathname === to
  return pathname === to || pathname.startsWith(to + '/')
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; replace?: boolean }

export function Link({ to, replace, onClick, ...rest }: LinkProps) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(to, { replace })
  }
  return <a href={to} onClick={handle} {...rest} />
}
