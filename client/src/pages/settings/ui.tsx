import { useState, type ReactNode } from 'react'
import { MessagePrivacy, StatusPrivacy } from '@/shared/api'
import { useMe } from '@/entities/session'
import { useRelations } from '@/entities/friendship'
import { UserCard, useUser } from '@/entities/user'
import { useLogout } from '@/features/auth'
import { useBlockActions } from '@/features/block-user'
import { AvatarEditor, ProfileForm, useChangeEmail, useDeleteAccount, usePrivacy } from '@/features/profile-edit'
import { Button, ConfirmDialog, CountBadge, EmptyState, Icon, Input, Notice, PageHeader, RadioDot, type IconName } from '@/shared/ui'
import { Link, cn, navigate } from '@/shared/lib'

type Section = 'profile' | 'privacy' | 'account' | 'blacklist'

function SettingsNav({ active }: { active: Section }) {
  const me = useMe()
  const rel = useRelations(me.id)
  const logout = useLogout()
  const items: Array<[Section, string, IconName, number?]> = [
    ['profile', 'Профиль', 'user'],
    ['privacy', 'Приватность', 'shield'],
    ['account', 'Аккаунт', 'key-round'],
    ['blacklist', 'Чёрный список', 'ban', rel.blocked.length],
  ]
  return (
    <nav className="sticky top-0 flex h-screen w-[260px] shrink-0 flex-col gap-1 border-r border-line-subtle bg-bg-base px-4 pt-7 pb-4">
      <div className="flex flex-col gap-0.5 px-2 pb-4">
        <h2 className="text-h2 font-semibold">Настройки</h2>
        <span className="font-mono text-caption text-fg-faint">// ~/.config/cybervoid</span>
      </div>
      {items.map(([key, label, icon, badge]) => {
        const on = key === active
        return (
          <Link
            key={key}
            to={`/settings/${key}`}
            replace
            className={cn('relative flex h-11 items-center gap-3 rounded-control pr-3 pl-3.5', on ? 'bg-accent-blue/12 text-fg-default' : 'text-fg-secondary hover:bg-bg-highlight')}
          >
            {on && <span className="absolute top-3 left-0 h-5 w-[3px] rounded-sm bg-accent-blue" />}
            <Icon name={icon} size={20} className={on ? 'text-accent-blue' : 'text-fg-muted'} />
            <span className="flex-1 text-body font-medium">{label}</span>
            {!!badge && <CountBadge count={badge} />}
          </Link>
        )
      })}
      <div className="flex-1" />
      <button type="button" onClick={logout} className="flex h-11 items-center gap-3 rounded-control pr-3 pl-3.5 text-accent-red hover:bg-accent-red/10">
        <Icon name="log-out" size={20} />
        <span className="text-body font-medium">Выйти из аккаунта</span>
      </button>
    </nav>
  )
}

function SetCard({ title, sub, children, danger }: { title: string; sub?: string; children: ReactNode; danger?: boolean }) {
  return (
    <section className={cn('flex flex-col gap-4 rounded-card border bg-bg-surface p-5', danger ? 'border-accent-red/35' : 'border-line-subtle')}>
      <div className="flex flex-col gap-0.5">
        <h3 className={cn('text-h3 font-semibold', danger ? 'text-accent-red' : 'text-fg-default')}>{title}</h3>
        {sub && <p className="text-caption text-fg-muted">{sub}</p>}
      </div>
      {children}
    </section>
  )
}

function RadioCard({ title, desc, icon, selected, busy, onSelect }: { title: string; desc: string; icon: IconName; selected: boolean; busy?: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={busy}
      className={cn('flex w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left transition-colors', selected ? 'border-accent-blue/60 bg-accent-blue/7' : 'border-line-default bg-bg-deep hover:border-line-strong')}
    >
      <RadioDot selected={selected} />
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-body font-medium text-fg-default">{title}</span>
        <span className="text-caption text-fg-muted">{desc}</span>
      </span>
      <Icon name={icon} size={20} className={selected ? 'text-accent-blue' : 'text-fg-faint'} />
    </button>
  )
}

function ProfileSection() {
  const me = useMe()
  return (
    <>
      <PageHeader title="Профиль" subtitle="Так вас видят другие пользователи" right={<Button variant="ghost" icon="eye" onClick={() => navigate(`/users/${me.id}?preview=1`)}>Посмотреть профиль</Button>} />
      <SetCard title="Аватар"><AvatarEditor /></SetCard>
      <SetCard title="Основное"><ProfileForm key={me.id} /></SetCard>
    </>
  )
}

function PrivacySection() {
  const { value, update, saving } = usePrivacy()
  const M = MessagePrivacy
  const S = StatusPrivacy
  return (
    <>
      <PageHeader title="Приватность" subtitle="Кто может писать вам и видеть ваш статус" />
      <SetCard title="Кто может писать мне" sub="privacy_messages">
        <RadioCard title="Все" desc="Любой пользователь, кроме тех, кто в вашем чёрном списке" icon="globe" selected={value.privacy_messages === M.EVERYONE} busy={!!saving} onSelect={() => update({ privacy_messages: M.EVERYONE })} />
        <RadioCard title="Только друзья" desc="Остальные увидят неактивную кнопку «Написать»" icon="users" selected={value.privacy_messages === M.FRIENDS} busy={!!saving} onSelect={() => update({ privacy_messages: M.FRIENDS })} />
        <RadioCard title="Никто" desc="Никто не сможет начать с вами личный чат. Групповые чаты работают как обычно" icon="lock" selected={value.privacy_messages === M.NOBODY} busy={!!saving} onSelect={() => update({ privacy_messages: M.NOBODY })} />
      </SetCard>
      <SetCard title="Кто видит, что я в сети" sub="privacy_status">
        <RadioCard title="Все" desc="Статус «в сети» и время последнего визита видны всем" icon="globe" selected={value.privacy_status === S.EVERYONE} busy={!!saving} onSelect={() => update({ privacy_status: S.EVERYONE })} />
        <RadioCard title="Только друзья" desc="Остальным покажем «статус скрыт»" icon="users" selected={value.privacy_status === S.FRIENDS} busy={!!saving} onSelect={() => update({ privacy_status: S.FRIENDS })} />
        <RadioCard title="Никто" desc="Статус скрыт от всех, включая друзей" icon="eye-off" selected={value.privacy_status === S.NOBODY} busy={!!saving} onSelect={() => update({ privacy_status: S.NOBODY })} />
      </SetCard>
      <Notice>Изменения сохраняются сразу. Пользователи из чёрного списка в любом случае не могут вам писать.</Notice>
    </>
  )
}

function BlockedRow({ id, filter, onUnblock }: { id: string; filter: string; onUnblock: () => void }) {
  const u = useUser(id)
  const f = filter.trim().toLowerCase()
  if (f && u && !u.display_name.toLowerCase().includes(f) && !u.username.toLowerCase().includes(f)) return null
  return <UserCard user={u} meta="В вашем чёрном списке" actions={<Button size="sm" variant="secondary" icon="ban" onClick={onUnblock}>Разблокировать</Button>} />
}

function BlacklistSection() {
  const me = useMe()
  const rel = useRelations(me.id)
  const block = useBlockActions()
  const [filter, setFilter] = useState('')
  const n = rel.blocked.length
  return (
    <>
      <PageHeader title="Чёрный список" subtitle={`${n} ${n % 10 === 1 && n % 100 !== 11 ? 'пользователь' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'пользователя' : 'пользователей'}`} />
      {n > 0 && <Input leftIcon="search" placeholder="Поиск в чёрном списке" value={filter} onChange={(e) => setFilter(e.target.value)} />}
      <div className="flex flex-col gap-2.5">
        {n ? rel.blocked.map((id) => <BlockedRow key={id} id={id} filter={filter} onUnblock={() => block.unblock(id)} />) : <EmptyState icon="ban" title="Список пуст" text="Заблокировать пользователя можно в его профиле через меню «⋯»." />}
      </div>
      <Notice tone="info" icon="ban">Заблокированные пользователи видят только ваше имя и @username и не могут писать вам в личные сообщения. При блокировке дружба и заявки удаляются.</Notice>
    </>
  )
}

function AccountSection() {
  const me = useMe()
  const del = useDeleteAccount()
  const email = useChangeEmail()
  const [value, setValue] = useState('')
  const [confirm, setConfirm] = useState(false)
  return (
    <>
      <PageHeader title="Аккаунт" subtitle="Почта, выход и удаление" />
      <SetCard title="Электронная почта" sub="Используется для входа вместе с @username">
        <Input label="Новый email" leftIcon="mail" type="email" placeholder="you@example.com" value={value} onChange={(e) => setValue(e.target.value)} />
        <div className="flex justify-end">
          <Button variant="secondary" size="sm" disabled={!value} loading={email.busy} onClick={async () => (await email.change(value)) && setValue('')}>Сохранить email</Button>
        </div>
      </SetCard>
      <SetCard title="Удаление аккаунта" sub="Профиль и посты будут удалены без возможности восстановления. Сообщения останутся в чатах от «Удалённого аккаунта»." danger>
        <div><Button variant="danger" icon="trash-2" onClick={() => setConfirm(true)}>Удалить аккаунт</Button></div>
      </SetCard>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} icon="trash-2" title={`Удалить аккаунт @${me.username}?`} text="Это действие нельзя отменить." confirmLabel="Удалить навсегда" onConfirm={del} />
    </>
  )
}

/** Настройки (Figma: 05 · Настройки) — отдельная навигация + разделы */
export function SettingsPage({ section }: { section: string }) {
  const s = (['profile', 'privacy', 'account', 'blacklist'].includes(section) ? section : 'profile') as Section
  return (
    <div className="flex min-h-screen">
      <SettingsNav active={s} />
      <div className="min-w-0 flex-1 px-12 py-8">
        <div className="flex w-full max-w-[680px] flex-col gap-5">
          {s === 'profile' && <ProfileSection />}
          {s === 'privacy' && <PrivacySection />}
          {s === 'blacklist' && <BlacklistSection />}
          {s === 'account' && <AccountSection />}
        </div>
      </div>
    </div>
  )
}
