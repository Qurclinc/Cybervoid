import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { adminApi, type DashboardStatistics } from '@/shared/api'
import { isStaff, useMe } from '@/entities/session'
import { Button, Card, EmptyState, Icon, Overline, Skeleton, useToast, type IconName } from '@/shared/ui'
import { errorText, navigate } from '@/shared/lib'
import { ActivityLineChart, DailyBarChart, ShareDonutChart } from './charts'
import { exportStatisticsPdf } from './pdfExport'

function toDateInput(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function daysAgo(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - (days - 1))
  return toDateInput(d)
}

function MetricCard({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string
  value: number | string
  sub: string
  icon: IconName
  tone: 'blue' | 'magenta' | 'cyan' | 'green'
}) {
  const palette = {
    blue: 'bg-accent-blue/12 text-accent-blue',
    magenta: 'bg-accent-magenta/12 text-accent-magenta',
    cyan: 'bg-accent-cyan/12 text-accent-cyan',
    green: 'bg-accent-green/12 text-accent-green',
  }[tone]
  return (
    <div className="flex flex-col gap-3 rounded-card border border-line-subtle bg-bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <Overline>{label}</Overline>
        <span className={`flex size-9 items-center justify-center rounded-[10px] ${palette}`}>
          <Icon name={icon} size={18} />
        </span>
      </div>
      <span className="font-mono text-display font-bold tracking-tight text-fg-default">{value}</span>
      <span className="text-caption text-fg-muted">{sub}</span>
    </div>
  )
}

const PRESETS = [
  { days: 7, label: '7 дней' },
  { days: 14, label: '14 дней' },
  { days: 30, label: '30 дней' },
  { days: 90, label: '90 дней' },
] as const

/** Админ-панель со статистикой сообщений и публикаций за период + экспорт PDF */
export function DashboardPage() {
  const me = useMe()
  const toast = useToast()
  const staff = isStaff(me)

  const [dateFrom, setDateFrom] = useState(() => daysAgo(30))
  const [dateTo, setDateTo] = useState(() => toDateInput(new Date()))
  const [activePreset, setActivePreset] = useState<number | null>(30)
  const [data, setData] = useState<DashboardStatistics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  const fetchStats = useCallback(
    async (from: string, to: string, signal?: AbortSignal) => {
      if (!staff) return
      setLoading(true)
      setError(null)
      try {
        const res = await adminApi.getStatistics(
          {
            date_from: `${from}T00:00:00Z`,
            date_to: `${to}T23:59:59Z`,
          },
          { signal },
        )
        if (!signal?.aborted) setData(res)
      } catch (e) {
        if (signal?.aborted) return
        setError(errorText(e))
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [staff],
  )

  useEffect(() => {
    if (!staff) return
    const controller = new AbortController()
    fetchStats(dateFrom, dateTo, controller.signal)
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff])

  if (!staff) {
    return (
      <div className="mx-auto w-full max-w-[1032px] py-10">
        <EmptyState
          icon="shield"
          tone="red"
          title="Доступ ограничен"
          text="Панель статистики доступна только пользователям с правами администратора."
          action={<Button size="sm" icon="arrow-left" onClick={() => navigate('/')}>Вернуться в ленту</Button>}
        />
      </div>
    )
  }

  const applyPreset = (days: number) => {
    const from = daysAgo(days)
    const to = toDateInput(new Date())
    setDateFrom(from)
    setDateTo(to)
    setActivePreset(days)
    fetchStats(from, to)
  }

  const onApplyRange = (e: FormEvent) => {
    e.preventDefault()
    if (!dateFrom || !dateTo) return
    if (dateFrom > dateTo) {
      toast('error', 'Некорректный период', 'Дата начала не может быть позже даты окончания')
      return
    }
    setActivePreset(null)
    fetchStats(dateFrom, dateTo)
  }

  const onExportPdf = () => {
    if (!data) return
    setExporting(true)
    try {
      exportStatisticsPdf(data, `${me.display_name} (@${me.username})`)
      toast('success', 'PDF-отчёт сформирован')
    } catch (e) {
      toast('error', 'Не удалось экспортировать PDF', errorText(e))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 pb-10">
      {/* Заголовок и кнопка экспорта PDF */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Overline>// администрирование</Overline>
          <h1 className="text-h1 font-semibold text-fg-default">Статистика платформы</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            icon="refresh-cw"
            loading={loading}
            onClick={() => fetchStats(dateFrom, dateTo)}
          >
            Обновить
          </Button>
          <Button
            variant="primary"
            icon="file-down"
            loading={exporting}
            disabled={!data || loading}
            onClick={onExportPdf}
          >
            Экспорт PDF
          </Button>
        </div>
      </div>

      {/* Панель выбора периода */}
      <form
        onSubmit={onApplyRange}
        className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line-subtle bg-bg-surface p-4"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.days}
              type="button"
              onClick={() => applyPreset(p.days)}
              className={`h-8 rounded-lg px-3 font-mono text-caption font-medium transition-colors ${
                activePreset === p.days
                  ? 'bg-accent-blue text-fg-on-accent'
                  : 'bg-bg-deep text-fg-secondary hover:bg-bg-highlight hover:text-fg-default'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 font-mono text-caption text-fg-muted">
            <span>с</span>
            <input
              type="date"
              value={dateFrom}
              max={dateTo}
              onChange={(e) => {
                setDateFrom(e.target.value)
                setActivePreset(null)
              }}
              className="h-9 rounded-control border border-line-default bg-bg-deep px-3 font-mono text-label text-fg-default outline-none focus:border-accent-blue"
            />
          </label>
          <label className="flex items-center gap-2 font-mono text-caption text-fg-muted">
            <span>по</span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom}
              onChange={(e) => {
                setDateTo(e.target.value)
                setActivePreset(null)
              }}
              className="h-9 rounded-control border border-line-default bg-bg-deep px-3 font-mono text-label text-fg-default outline-none focus:border-accent-blue"
            />
          </label>
          <Button type="submit" size="sm" icon="calendar" loading={loading}>
            Рассчитать
          </Button>
        </div>
      </form>

      {error && (
        <EmptyState
          icon="circle-alert"
          tone="red"
          title="Не удалось загрузить статистику"
          text={error}
          action={<Button size="sm" icon="refresh-cw" onClick={() => fetchStats(dateFrom, dateTo)}>Повторить</Button>}
        />
      )}

      {loading && !data && (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[140px] rounded-card" />)}
          </div>
          <Skeleton className="h-[340px] rounded-card" />
          <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
            <Skeleton className="h-[260px] rounded-card" />
            <Skeleton className="h-[260px] rounded-card" />
          </div>
        </div>
      )}

      {data && (
        <>
          {/* KPI-карточки */}
          <div className="grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
            <MetricCard
              label="// сообщения"
              value={data.totals.messages_count}
              sub={`в среднем ${data.totals.avg_messages_per_day} в день`}
              icon="message-circle"
              tone="blue"
            />
            <MetricCard
              label="// публикации"
              value={data.totals.posts_count}
              sub={`в среднем ${data.totals.avg_posts_per_day} в день`}
              icon="file-text"
              tone="magenta"
            />
            <MetricCard
              label="// новые пользователи"
              value={data.totals.new_users_count}
              sub={`всего в системе: ${data.totals.total_users_count}`}
              icon="users"
              tone="cyan"
            />
            <MetricCard
              label="// активные чаты"
              value={data.totals.active_chats_count}
              sub="чаты с сообщениями за период"
              icon="activity"
              tone="green"
            />
          </div>

          {/* Основной график активности */}
          <Card title="// динамика активности по дням">
            <ActivityLineChart data={data.daily} />
          </Card>

          {/* Раздельные столбчатые диаграммы: сообщения и публикации */}
          <div className="grid grid-cols-2 gap-4 max-md:grid-cols-1">
            <Card title="// написанные сообщения">
              <DailyBarChart data={data.daily} metric="messages" color="#7aa2f7" unitLabel="сообщ." />
            </Card>
            <Card title="// опубликованные записи">
              <DailyBarChart data={data.daily} metric="posts" color="#bb9af7" unitLabel="зап." />
            </Card>
          </div>

          {/* Соотношение и детализация по дням */}
          <div className="grid grid-cols-12 gap-4 max-lg:grid-cols-1">
            <div className="col-span-5 max-lg:col-span-1">
              <Card title="// структура активности">
                <ShareDonutChart
                  messages={data.totals.messages_count}
                  posts={data.totals.posts_count}
                  users={data.totals.new_users_count}
                />
              </Card>
            </div>
            <div className="col-span-7 max-lg:col-span-1">
              <Card title={`// детализация по дням · ${data.daily.length}`}>
                <div className="max-h-[260px] overflow-y-auto rounded-control border border-line-subtle">
                  <table className="w-full border-collapse text-left font-mono text-caption">
                    <thead className="sticky top-0 bg-bg-deep text-fg-faint">
                      <tr>
                        <th className="px-3.5 py-2.5 font-medium">Дата</th>
                        <th className="px-3.5 py-2.5 text-right font-medium">Сообщения</th>
                        <th className="px-3.5 py-2.5 text-right font-medium">Записи</th>
                        <th className="px-3.5 py-2.5 text-right font-medium">Новые польз.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle">
                      {[...data.daily].reverse().map((row) => (
                        <tr key={row.date} className="hover:bg-bg-highlight/40">
                          <td className="px-3.5 py-2 text-fg-secondary">{row.date}</td>
                          <td className="px-3.5 py-2 text-right text-accent-blue">{row.messages}</td>
                          <td className="px-3.5 py-2 text-right text-accent-magenta">{row.posts}</td>
                          <td className="px-3.5 py-2 text-right text-accent-cyan">{row.users}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
