import { Button, LogoMark } from '@/shared/ui'
import { navigate } from '@/shared/lib'

/** 404 (Figma: 404 / Not found) — знак с «глитчем» */
export function NotFoundPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 py-24 text-center">
      <div className="relative h-[140px] w-[200px]">
        <LogoMark size={120} className="absolute top-[14px] left-[34px] opacity-35" />
        <LogoMark size={120} className="absolute top-[6px] left-[47px] opacity-20" />
        <LogoMark size={120} className="absolute top-[10px] left-[40px]" />
      </div>
      <span className="font-mono text-[64px] leading-[72px] font-bold">404</span>
      <h2 className="text-h2 font-semibold text-fg-secondary">Страница ушла в пустоту</h2>
      <p className="text-body text-fg-muted">Возможно, пост удалён или пользователь сменил @username.</p>
      <Button icon="arrow-left" onClick={() => navigate('/')}>Вернуться в ленту</Button>
    </div>
  )
}
