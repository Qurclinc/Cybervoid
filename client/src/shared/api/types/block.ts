import type { UUID } from './common'

/** Запись чёрного списка: user_id заблокировал blocked_user_id */
export interface BlockPublic {
  user_id: UUID
  blocked_user_id: UUID
}
