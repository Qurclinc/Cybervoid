import { useEffect, type ReactNode } from 'react'
import { useSession } from '@/entities/session'
import { AppLayout } from '@/widgets/app-layout'
import { AuthPage } from '@/pages/auth'
import { FeedPage } from '@/pages/feed'
import { ProfilePage } from '@/pages/profile'
import { FriendsPage } from '@/pages/friends'
import { ChatsPage } from '@/pages/chats'
import { SettingsPage } from '@/pages/settings'
import { DashboardPage } from '@/pages/dashboard'
import { NotFoundPage } from '@/pages/not-found'
import { Wordmark, LogoMark } from '@/shared/ui'
import { matchPath, navigate, useLocation } from '@/shared/lib'

/** Сплэш-загрузка, пока проверяется сессия (Figma: App loader) */
function AppLoader() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-7 bg-bg-base">
      <div className="relative size-[168px]">
        <svg viewBox="0 0 168 168" className="absolute inset-0 animate-spin [animation-duration:1.2s]">
          <defs>
            <linearGradient id="cv-loader" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7dcfff" />
              <stop offset="1" stopColor="#bb9af7" />
            </linearGradient>
          </defs>
          <circle cx="84" cy="84" r="81.5" fill="none" stroke="#292e42" strokeWidth="5" />
          <path d="M84 2.5 A81.5 81.5 0 0 1 154.6 124.75" fill="none" stroke="url(#cv-loader)" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <LogoMark size={84} className="absolute top-[42px] left-[42px]" />
      </div>
      <div className="flex flex-col items-center gap-2.5">
        <Wordmark className="text-h1" />
        <span className="font-mono text-mono text-fg-muted">инициализация…</span>
      </div>
      <div className="h-[3px] w-60 overflow-hidden rounded-sm bg-line-default">
        <div className="h-full w-2/5 animate-shimmer rounded-sm bg-[linear-gradient(90deg,#7dcfff,#bb9af7,#7dcfff)] bg-size-[200%_100%]" />
      </div>
    </div>
  )
}

function Redirect({ to }: { to: string }) {
  useEffect(() => navigate(to, { replace: true }), [to])
  return null
}

interface RouteDef {
  path: string
  guest?: boolean
  render: (params: Record<string, string>) => ReactNode
}

const ROUTES: RouteDef[] = [
  { path: '/login', guest: true, render: () => <AuthPage mode="login" /> },
  { path: '/register', guest: true, render: () => <AuthPage mode="register" /> },
  { path: '/', render: () => <AppLayout><FeedPage /></AppLayout> },
  { path: '/users/:userId', render: (p) => <AppLayout><ProfilePage key={p.userId} userId={p.userId} /></AppLayout> },
  { path: '/friends', render: () => <AppLayout><FriendsPage /></AppLayout> },
  { path: '/chats/:chatId?', render: (p) => <AppLayout collapsed bare><ChatsPage chatId={p.chatId ?? null} /></AppLayout> },
  { path: '/settings/:section?', render: (p) => <AppLayout bare><SettingsPage section={p.section ?? 'profile'} /></AppLayout> },
  { path: '/dashboard', render: () => <AppLayout><DashboardPage /></AppLayout> },
]

/** Карта маршрутов и гарды: гость → /login, авторизованный на /login → / */
export function AppRouter() {
  const { status } = useSession()
  const { pathname } = useLocation()
  if (status === 'loading') return <AppLoader />

  for (const route of ROUTES) {
    const params = matchPath(route.path, pathname)
    if (!params) continue
    if (route.guest && status === 'authorized') return <Redirect to="/" />
    if (!route.guest && status !== 'authorized') return <Redirect to="/login" />
    return <>{route.render(params)}</>
  }
  return status === 'authorized' ? <AppLayout><NotFoundPage /></AppLayout> : <Redirect to="/login" />
}
