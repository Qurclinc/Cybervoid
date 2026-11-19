import type { UUID } from './common'
import type { FriendshipStatus } from './enums'

/** Запись отношений: и заявка (PENDING), и дружба (ACCEPTED) */
export interface FriendshipPublic {
  id: UUID
  requester_id: UUID
  addressee_id: UUID
  status: FriendshipStatus
}

/** Заявки, ожидающие ответа */
export interface FriendRequestsPublic {
  /** Отправленные текущему пользователю */
  incoming: FriendshipPublic[]
  /** Отправленные текущим пользователем */
  outgoing: FriendshipPublic[]
}
