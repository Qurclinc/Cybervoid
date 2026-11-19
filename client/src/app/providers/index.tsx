import type { ReactNode } from 'react'
import { ToastProvider } from '@/shared/ui'
import { SessionProvider } from './SessionProvider'
import { RealtimeProvider } from './RealtimeProvider'

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <SessionProvider>
        <RealtimeProvider>{children}</RealtimeProvider>
      </SessionProvider>
    </ToastProvider>
  )
}
