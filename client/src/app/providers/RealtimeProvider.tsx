import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChatMemberRole, ChatType, createRealtimeConnection, type RealtimeConnection, type RealtimeStatus } from '@/shared/api'
import { RealtimeContext, useSession } from '@/entities/session'
import { chatActivity, getMembers, notifyChatsChanged } from '@/entities/chat'
import { loadRelations } from '@/entities/friendship'
import { getUser } from '@/entities/user'
import { useToast } from '@/shared/ui'
import { navigate } from '@/shared/lib'

const nameOf = async (id: string) => (await getUser(id))?.display_name ?? 'Пользователь'
const shortText = (s: string) => (s.length > 80 ? s.slice(0, 80) + '…' : s)

/**
 * Одно WebSocket-соединение на приложение: открывается после входа, закрывается при выходе.
 * Здесь же глобальные реакции на события: заявки в друзья, приглашения в чаты, исключение, роли,
 * тосты о новых сообщениях вне мессенджера
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { status: session, user } = useSession()
  const toast = useToast()
  const [status, setStatus] = useState<RealtimeStatus>('idle')
  const [connection, setConnection] = useState<RealtimeConnection | null>(null)
  const myId = user?.id

  useEffect(() => {
    if (session !== 'authorized' || !myId) return
    const conn = createRealtimeConnection({ onStatusChange: setStatus })
    const inChat = (chatId: string) => window.location.pathname === `/chats/${chatId}`

    const offs = [
      conn.on('NEW_MESSAGE', async (m) => {
        chatActivity.onMessage(m, myId)
        // Вне мессенджера — короткое уведомление
        if (m.sender_id && m.sender_id !== myId && !window.location.pathname.startsWith('/chats')) {
          const text = m.payload.trim() || (m.attachments.length ? 'Вложение' : '')
          toast('info', await nameOf(m.sender_id), shortText(text))
        }
      }),
      conn.on('DELETE_MESSAGE', (d) => chatActivity.onDelete(d.chat_id, d.message_id)),

      conn.on('FRIENDSHIP_UPDATED', async ({ action, friendship, actor_id }) => {
        await loadRelations(myId).catch(() => {})
        if (actor_id === myId) return
        if (action === 'request') toast('info', 'Новая заявка в друзья', `${await nameOf(actor_id)} хочет добавить вас в друзья`)
        if (action === 'accepted' && friendship.requester_id === myId) toast('success', 'Заявка принята', `${await nameOf(actor_id)} теперь в друзьях`)
      }),

      conn.on('CHAT_CREATED', async ({ chat, actor_id }) => {
        notifyChatsChanged()
        if (actor_id === myId) return
        if (chat.type === ChatType.GROUP) toast('info', 'Вас добавили в чат', `«${chat.title}» · пригласил(а) ${await nameOf(actor_id)}`)
        else toast('info', 'Новый личный чат', `${await nameOf(actor_id)} начал(а) с вами переписку`)
      }),
      conn.on('CHAT_UPDATED', () => notifyChatsChanged()),
      conn.on('CHAT_REMOVED', ({ chat_id, actor_id, reason }) => {
        chatActivity.forget(chat_id)
        notifyChatsChanged()
        if (inChat(chat_id)) navigate('/chats', { replace: true })
        if (actor_id === myId) return
        if (reason === 'kicked') toast('info', 'Вас исключили из чата')
        if (reason === 'deleted') toast('info', 'Чат удалён', 'Владелец удалил чат')
      }),
      conn.on('CHAT_MEMBERS_UPDATED', ({ chat_id, user_id, role, actor_id }) => {
        getMembers(chat_id, true).catch(() => {})
        if (user_id === myId && actor_id !== myId && role !== undefined) {
          toast('info', role >= ChatMemberRole.ADMIN ? 'Вы теперь администратор чата' : 'Права администратора сняты')
        }
      }),
    ]
    conn.connect()
    setConnection(conn)
    return () => {
      offs.forEach((off) => off())
      conn.disconnect()
      setConnection(null)
      setStatus('idle')
    }
  }, [session, myId, toast])

  const value = useMemo(() => ({ connection, status }), [connection, status])
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}
