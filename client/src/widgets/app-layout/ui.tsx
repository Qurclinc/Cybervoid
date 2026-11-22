import type { ReactNode } from 'react'
import { isStaff, useMe, useRealtimeStatus } from '@/entities/session'
import { UserAvatar } from '@/entities/user'
import { useRelations } from '@/entities/friendship'
import { totalUnread, useChatActivity } from '@/entities/chat'
import { useLogout } from '@/features/auth'
import { Button, CountBadge, Icon, IconButton, Logo, LogoMark, Overline, Spinner, type IconName } from '@/shared/ui'
import { Link, cn, isActivePath, navigate, useLocation } from '@/shared/lib'

interface NavDef {
  to: string
  label: string
  icon: IconName
  badge?: number
}

function NavItem({ item, active, collapsed }: { item: NavDef; active: boolean; collapsed: boolean }) {
  return (
    <Link
      to={item.to}
      title={collapsed ? item.label : undefined}
      className={cn(
        'relative flex h-11 items-center rounded-control transition-colors',
        collapsed ? 'w-11 justify-center' : 'w-full gap-3 pr-3 pl-3.5',
        active ? 'bg-accent-blue/12 text-fg-default' : 'text-fg-secondary hover:bg-bg-highlight hover:text-fg-default',
      )}
    >
      {active && <span className="absolute top-3 left-0 h-5 w-[3px] rounded-sm bg-accent-blue" />}
      <Icon name={item.icon} size={20} className={active ? 'text-accent-blue' : 'text-fg-muted'} />
      {!collapsed && <span className="flex-1 text-body font-medium">{item.label}</span>}
      {!!item.badge && (collapsed ? <CountBadge count={item.badge} className="absolute -top-0.5 -right-1.5" /> : <CountBadge count={item.badge} />)}
    </Link>
  )
}

/** Боковая навигация (Figma: Sidebar collapsed=false|true) */
export function Sidebar({ collapsed = false }: { collapsed?: boolean }) {
  const me = useMe()
  const { pathname } = useLocation()
  const relations = useRelations(me.id)
  const activity = useChatActivity()
  const logout = useLogout()
  const items: NavDef[] = [
    { to: '/', label: 'Лента', icon: 'house' },
    { to: `/users/${me.id}`, label: 'Профиль', icon: 'user' },
    { to: '/friends', label: 'Друзья', icon: 'users', badge: relations.incoming.length },
    { to: '/chats', label: 'Сообщения', icon: 'message-circle', badge: totalUnread(activity) },
    { to: '/settings', label: 'Настройки', icon: 'settings' },
    ...(isStaff(me) ? [{ to: '/dashboard', label: 'Статистика', icon: 'bar-chart-3' as const }] : []),
  ]
  const compose = () => navigate(`/users/${me.id}?compose=1`)
  return (
    <aside
      className={cn(
        'sticky top-0 flex h-screen shrink-0 flex-col border-r border-line-subtle bg-bg-deep pt-5 pb-4',
        collapsed ? 'w-[76px] items-center px-4' : 'w-[248px] px-4',
      )}
    >
      <Link to="/" className={cn('flex', collapsed ? 'pb-7' : 'px-2 pt-1 pb-7')}>
        {collapsed ? <LogoMark size={40} /> : <Logo />}
      </Link>
      {!collapsed && <Overline className="px-2">// навигация</Overline>}
      <nav className={cn('flex flex-col', collapsed ? 'items-center gap-1.5' : 'gap-1 pt-2')}>
        {items.map((item) => (
          <NavItem key={item.to} item={item} collapsed={collapsed} active={isActivePath(item.to, pathname)} />
        ))}
      </nav>
      <div className="flex-1" />
      {collapsed ? (
        <>
          <IconButton icon="pen-line" variant="primary" label="Написать пост" onClick={compose} />
          <div className="h-4" />
          <Link to={`/users/${me.id}`} title={me.display_name}>
            <UserAvatar user={me} size="sm" online />
          </Link>
        </>
      ) : (
        <>
          <Button icon="pen-line" block onClick={compose}>
            Написать пост
          </Button>
          <div className="h-4" />
          <div className="flex items-center gap-2.5 rounded-xl border border-line-subtle bg-bg-surface py-2.5 pr-2 pl-2.5">
            <Link to={`/users/${me.id}`} className="flex min-w-0 flex-1 items-center gap-2.5">
              <UserAvatar user={me} size="sm" online />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-label font-medium text-fg-default">{me.display_name}</span>
                <span className="truncate font-mono text-caption text-fg-faint">@{me.username}</span>
              </span>
            </Link>
            <IconButton icon="log-out" size="sm" label="Выйти" onClick={logout} />
          </div>
        </>
      )}
    </aside>
  )
}

/** Баннер соединения WebSocket (Figma: ConnectionBanner) */
function ConnectionBanner() {
  const status = useRealtimeStatus()
  if (status !== 'reconnecting' && status !== 'closed') return null
  return (
    <div className="mx-auto mt-3 flex w-full max-w-[1032px] items-center gap-2.5 rounded-control border border-accent-yellow/35 bg-accent-yellow/10 px-3.5 py-2">
      <Spinner size="sm" />
      <span className="flex-1 text-body text-accent-yellow">Нет соединения с сервером. Переподключаемся…</span>
    </div>
  )
}

/** Каркас авторизованной части: сайдбар + контент */
export function AppLayout({ children, collapsed, bare }: { children: ReactNode; collapsed?: boolean; bare?: boolean }) {
  return (
    <div className="flex min-h-screen bg-bg-base">
      <Sidebar collapsed={collapsed} />
      <main className={cn('flex min-w-0 flex-1 flex-col', !bare && 'px-10 py-7')}>
        {!bare && <ConnectionBanner />}
        {children}
      </main>
    </div>
  )
}
