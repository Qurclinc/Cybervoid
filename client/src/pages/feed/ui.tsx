import { useMe } from '@/entities/session'
import { PostFeed } from '@/widgets/post-feed'
import { FeedRail } from '@/widgets/friends-panel'
import { Button, EmptyState, Icon, PageHeader } from '@/shared/ui'
import { Link, navigate } from '@/shared/lib'

/** Лента (Figma: Лента / Feed): посты друзей + правая колонка */
export function FeedPage() {
  const me = useMe()
  return (
    <div className="flex justify-center gap-8">
      <div className="flex w-full max-w-[680px] min-w-0 flex-col gap-5">
        <PageHeader title="Лента" subtitle="Посты ваших друзей, новые сверху" />
        <div className="flex items-center gap-3 rounded-xl border border-accent-magenta/20 bg-accent-magenta/6 px-4 py-3">
          <Icon name="pen-line" size={18} className="text-accent-magenta" />
          <p className="flex-1 text-body text-fg-secondary">
            Посты пишутся на вашей стене.{' '}
            <Link to={`/users/${me.id}?compose=1`} className="text-accent-magenta hover:underline">Открыть профиль →</Link>
          </p>
        </div>
        <PostFeed
          emptyState={
            <EmptyState
              icon="house"
              title="Лента пока пуста"
              text="Добавьте друзей — их посты появятся здесь."
              action={<Button size="sm" icon="user-plus" onClick={() => navigate('/friends?tab=search')}>Найти людей</Button>}
            />
          }
        />
      </div>
      <FeedRail />
    </div>
  )
}
