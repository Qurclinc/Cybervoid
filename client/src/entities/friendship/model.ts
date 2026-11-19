import { useEffect, useSyncExternalStore } from 'react'
import { blocksApi, friendsApi, FriendshipStatus, type FriendshipPublic, type UUID } from '@/shared/api'

/** Отношение текущего пользователя к другому (Figma: ProfileActions / UserRow relation) */
export type RelationKind = 'none' | 'friend' | 'outgoing' | 'incoming' | 'blocked'
export interface Relation {
  kind: RelationKind
  /** id записи friendships (для accept/remove) */
  friendshipId?: UUID
}

interface State {
  loaded: boolean
  me: UUID | null
  friends: FriendshipPublic[]
  incoming: FriendshipPublic[]
  outgoing: FriendshipPublic[]
  blocked: UUID[]
}

let state: State = { loaded: false, me: null, friends: [], incoming: [], outgoing: [], blocked: [] }
const listeners = new Set<() => void>()
let inflight: Promise<void> | null = null

const emit = () => listeners.forEach((l) => l())

/** Собеседник в записи отношений */
export function otherId(f: Pick<FriendshipPublic, 'requester_id' | 'addressee_id'>, me: UUID): UUID {
  return f.requester_id === me ? f.addressee_id : f.requester_id
}

/** Загрузить/перезагрузить друзей, заявки и ЧС текущего пользователя */
export function loadRelations(me: UUID): Promise<void> {
  if (inflight) return inflight
  inflight = Promise.all([friendsApi.list(), friendsApi.requests(), blocksApi.list()])
    .then(([friends, req, blocks]) => {
      state = {
        loaded: true,
        me,
        friends: friends.filter((f) => f.status === FriendshipStatus.ACCEPTED),
        incoming: req.incoming,
        outgoing: req.outgoing,
        blocked: blocks.map((b) => b.blocked_user_id),
      }
      emit()
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export function resetRelations() {
  state = { loaded: false, me: null, friends: [], incoming: [], outgoing: [], blocked: [] }
  emit()
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** Все отношения текущего пользователя (подгружаются один раз) */
export function useRelations(me: UUID): State & { reload: () => Promise<void> } {
  const snap = useSyncExternalStore(subscribe, () => state)
  useEffect(() => {
    if (!snap.loaded || snap.me !== me) loadRelations(me).catch(() => {})
  }, [me, snap.loaded, snap.me])
  return { ...snap, reload: () => loadRelations(me) }
}

export function relationOf(s: State, userId: UUID): Relation {
  if (s.blocked.includes(userId)) return { kind: 'blocked' }
  const me = s.me ?? ''
  const fr = s.friends.find((f) => otherId(f, me) === userId)
  if (fr) return { kind: 'friend', friendshipId: fr.id }
  const inc = s.incoming.find((f) => f.requester_id === userId)
  if (inc) return { kind: 'incoming', friendshipId: inc.id }
  const out = s.outgoing.find((f) => f.addressee_id === userId)
  if (out) return { kind: 'outgoing', friendshipId: out.id }
  return { kind: 'none' }
}

/** Отношение к одному пользователю */
export function useRelation(me: UUID, userId: UUID): Relation & { loaded: boolean } {
  const s = useRelations(me)
  return { ...relationOf(s, userId), loaded: s.loaded }
}
