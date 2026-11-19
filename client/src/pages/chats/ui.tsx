import { useState } from 'react'
import { ChatList } from '@/widgets/chat-list'
import { ChatWindow } from '@/widgets/chat-window'
import { NewChatModal } from '@/features/chat-create'
import { Button, LogoMark } from '@/shared/ui'

/** Мессенджер /chats/:chatId? (Figma: 04 · Сообщения) */
export function ChatsPage({ chatId }: { chatId: string | null }) {
  const [creating, setCreating] = useState(false)
  return (
    <div className="flex h-screen min-w-0 flex-1">
      <ChatList activeId={chatId} />
      {chatId ? (
        <ChatWindow key={chatId} chatId={chatId} />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <LogoMark size={96} />
          <h2 className="text-h2 font-semibold">Выберите чат</h2>
          <p className="text-body text-fg-muted">или начните новый — личный или групповой.<br />Ссылки-приглашения пока не поддерживаются.</p>
          <Button icon="plus" onClick={() => setCreating(true)}>Новый чат</Button>
          <NewChatModal open={creating} onClose={() => setCreating(false)} />
        </div>
      )}
    </div>
  )
}
