import { Providers } from './providers'
import { AppRouter } from './router'

/** Корень приложения: провайдеры (сессия, realtime, тосты) + роутер */
export function App() {
  return (
    <Providers>
      <AppRouter />
    </Providers>
  )
}
