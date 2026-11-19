import { LoginForm, RegisterForm } from '@/features/auth'
import { Logo, Skeleton } from '@/shared/ui'

/** Размытая «лента» на фоне: гость видит каркас приложения без данных */
function BlurredBackdrop() {
  const post = (k: number) => (
    <div key={k} className="flex flex-col gap-4 rounded-card border border-line-subtle bg-bg-surface p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-col gap-2"><Skeleton className="h-3 w-36" /><Skeleton className="h-2.5 w-24" /></div>
      </div>
      <Skeleton className="h-5 w-80" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-28 w-full rounded-xl" />
    </div>
  )
  return (
    <div className="pointer-events-none fixed inset-0 flex select-none" aria-hidden>
      <div className="flex w-[248px] shrink-0 flex-col gap-3 border-r border-line-subtle bg-bg-deep px-6 pt-6">
        <Logo />
        <div className="mt-8 flex flex-col gap-3">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-9 w-full rounded-control" />)}</div>
      </div>
      <div className="flex flex-1 justify-center gap-8 px-10 py-7">
        <div className="flex w-[680px] flex-col gap-5">
          <h1 className="text-h1 font-semibold">Лента</h1>
          {[0, 1, 2].map(post)}
        </div>
        <div className="flex w-[320px] flex-col gap-4">
          <Skeleton className="h-10 w-full rounded-control" />
          <Skeleton className="h-48 w-full rounded-card" />
          <Skeleton className="h-60 w-full rounded-card" />
        </div>
      </div>
    </div>
  )
}

/** Вход и регистрация — полупрозрачная карточка поверх размытой ленты (Figma: 06 · Вход и регистрация) */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-bg-base">
      <BlurredBackdrop />
      <div className="fixed inset-0 bg-bg-void/55 backdrop-blur-md" />
      <div className="pointer-events-none fixed top-[120px] left-[340px] size-[520px] rounded-full bg-accent-blue/10 blur-[120px]" />
      <div className="pointer-events-none fixed top-[360px] left-[700px] size-[420px] rounded-full bg-accent-magenta/10 blur-[120px]" />
      <div className="relative flex min-h-screen items-center justify-center p-4">
        <div
          className="w-full animate-fade-in rounded-3xl border border-fg-default/10 bg-bg-base/72 px-8 pt-8 pb-7 shadow-[0_30px_80px_rgb(0_0_0/0.6)] backdrop-blur-xl"
          style={{ maxWidth: mode === 'login' ? 440 : 520 }}
        >
          {mode === 'login' ? <LoginForm /> : <RegisterForm />}
        </div>
      </div>
    </div>
  )
}
