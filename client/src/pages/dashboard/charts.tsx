import { useMemo, useState } from 'react'
import type { DailyStatPoint } from '@/shared/api'

const shortDateFmt = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit' })
const fullDateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

function parseIsoDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function formatShortDay(iso: string): string {
  return shortDateFmt.format(parseIsoDay(iso))
}

export function formatLongDay(iso: string): string {
  return fullDateFmt.format(parseIsoDay(iso))
}

function niceMax(maxVal: number): number {
  if (maxVal <= 0) return 4
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxVal)))
  const norm = maxVal / magnitude
  const step = norm <= 1.2 ? 1.2 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10
  return Math.ceil((step * magnitude) / 4) * 4
}

/**
 * Комбинированный линейно-площадной SVG-график активности по дням:
 * сообщения (accent-blue), публикации (accent-magenta), новые пользователи (accent-cyan).
 */
export function ActivityLineChart({ data }: { data: DailyStatPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [visible, setVisible] = useState({ messages: true, posts: true, users: false })

  const width = 760
  const height = 270
  const pad = { top: 20, right: 20, bottom: 34, left: 46 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom

  const maxY = useMemo(() => {
    let m = 0
    for (const p of data) {
      if (visible.messages && p.messages > m) m = p.messages
      if (visible.posts && p.posts > m) m = p.posts
      if (visible.users && p.users > m) m = p.users
    }
    return niceMax(m)
  }, [data, visible])

  const xOf = (i: number) =>
    data.length <= 1 ? pad.left + innerW / 2 : pad.left + (i / (data.length - 1)) * innerW
  const yOf = (v: number) => pad.top + innerH - (v / maxY) * innerH

  const buildPath = (key: 'messages' | 'posts' | 'users') => {
    if (!data.length) return ''
    return data.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(p[key]).toFixed(1)}`).join(' ')
  }

  const buildArea = (key: 'messages' | 'posts' | 'users') => {
    if (!data.length) return ''
    const baseY = (pad.top + innerH).toFixed(1)
    const firstX = xOf(0).toFixed(1)
    const lastX = xOf(data.length - 1).toFixed(1)
    return `${buildPath(key)} L${lastX},${baseY} L${firstX},${baseY} Z`
  }

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxY * t))
  const labelStep = Math.max(1, Math.ceil(data.length / 8))
  const hovered = hoverIdx !== null ? data[hoverIdx] : null

  const series = [
    { key: 'messages' as const, label: 'Сообщения', color: '#7aa2f7', grad: 'cv-grad-msg' },
    { key: 'posts' as const, label: 'Записи', color: '#bb9af7', grad: 'cv-grad-post' },
    { key: 'users' as const, label: 'Новые пользователи', color: '#7dcfff', grad: 'cv-grad-user' },
  ]

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {series.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setVisible((v) => ({ ...v, [s.key]: !v[s.key] }))}
              className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-caption font-medium transition-colors ${
                visible[s.key]
                  ? 'border-line-strong bg-bg-elevated text-fg-default'
                  : 'border-line-subtle bg-transparent text-fg-faint hover:text-fg-muted'
              }`}
            >
              <span className="size-2 rounded-full" style={{ background: s.color, opacity: visible[s.key] ? 1 : 0.35 }} />
              {s.label}
            </button>
          ))}
        </div>
        {hovered ? (
          <div className="flex flex-wrap items-center gap-3 font-mono text-caption text-fg-secondary">
            <span className="text-fg-muted">{formatLongDay(hovered.date)}</span>
            {visible.messages && <span className="text-accent-blue">сообщ.: {hovered.messages}</span>}
            {visible.posts && <span className="text-accent-magenta">зап.: {hovered.posts}</span>}
            {visible.users && <span className="text-accent-cyan">польз.: {hovered.users}</span>}
          </div>
        ) : (
          <span className="font-mono text-caption text-fg-faint">Наведите на график для деталей</span>
        )}
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full min-w-[480px] select-none">
          <defs>
            <linearGradient id="cv-grad-msg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7aa2f7" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#7aa2f7" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="cv-grad-post" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bb9af7" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#bb9af7" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="cv-grad-user" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7dcfff" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#7dcfff" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Горизонтальная сетка и подписи Y */}
          {yTicks.map((val, idx) => {
            const y = yOf(val)
            return (
              <g key={idx}>
                <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#292e42" strokeDasharray={idx === 0 ? undefined : '3 4'} />
                <text x={pad.left - 10} y={y + 4} textAnchor="end" fill="#565f89" fontSize="11" fontFamily="JetBrains Mono, monospace">
                  {val}
                </text>
              </g>
            )
          })}

          {/* Подписи оси X */}
          {data.map((p, i) => {
            const show = i % labelStep === 0 || i === data.length - 1
            if (!show) return null
            return (
              <text key={p.date} x={xOf(i)} y={height - 10} textAnchor="middle" fill="#565f89" fontSize="11" fontFamily="JetBrains Mono, monospace">
                {formatShortDay(p.date)}
              </text>
            )
          })}

          {/* Площади и линии */}
          {series.map(
            (s) =>
              visible[s.key] && (
                <g key={s.key}>
                  <path d={buildArea(s.key)} fill={`url(#${s.grad})`} />
                  <path d={buildPath(s.key)} fill="none" stroke={s.color} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
                </g>
              ),
          )}

          {/* Вертикальный курсор при наведении */}
          {hoverIdx !== null && hovered && (
            <g>
              <line x1={xOf(hoverIdx)} y1={pad.top} x2={xOf(hoverIdx)} y2={pad.top + innerH} stroke="#565f89" strokeDasharray="3 3" />
              {series.map(
                (s) =>
                  visible[s.key] && (
                    <circle key={s.key} cx={xOf(hoverIdx)} cy={yOf(hovered[s.key])} r="4.5" fill={s.color} stroke="#1f2335" strokeWidth="2" />
                  ),
              )}
            </g>
          )}

          {/* Невидимые зоны наведения по дням */}
          {data.map((p, i) => {
            const stepW = data.length <= 1 ? innerW : innerW / (data.length - 1)
            const x = Math.max(pad.left, xOf(i) - stepW / 2)
            const w = Math.min(width - pad.right - x, stepW)
            return (
              <rect
                key={p.date}
                x={x}
                y={pad.top}
                width={Math.max(w, 6)}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            )
          })}
        </svg>
      </div>
    </div>
  )
}

/** Столбчатая диаграмма по дням для одной метрики */
export function DailyBarChart({
  data,
  metric,
  color,
  unitLabel,
}: {
  data: DailyStatPoint[]
  metric: 'messages' | 'posts'
  color: string
  unitLabel: string
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const width = 460
  const height = 200
  const pad = { top: 18, right: 12, bottom: 30, left: 38 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom

  const maxY = useMemo(() => niceMax(Math.max(0, ...data.map((d) => d[metric]))), [data, metric])
  const peak = useMemo(() => {
    let best: DailyStatPoint | null = null
    for (const p of data) {
      if (!best || p[metric] > best[metric]) best = p
    }
    return best
  }, [data, metric])

  const slotW = data.length ? innerW / data.length : innerW
  const barW = Math.max(3, Math.min(22, slotW * 0.68))
  const labelStep = Math.max(1, Math.ceil(data.length / 6))
  const hovered = hoverIdx !== null ? data[hoverIdx] : null

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between font-mono text-caption">
        {hovered ? (
          <span className="text-fg-secondary">
            {formatLongDay(hovered.date)}: <b style={{ color }}>{hovered[metric]}</b> {unitLabel}
          </span>
        ) : peak && peak[metric] > 0 ? (
          <span className="text-fg-faint">
            Пик: {formatShortDay(peak.date)} — <b className="text-fg-secondary">{peak[metric]}</b>
          </span>
        ) : (
          <span className="text-fg-faint">Нет активности за период</span>
        )}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full select-none">
        {[0, 0.5, 1].map((t, idx) => {
          const val = Math.round(maxY * t)
          const y = pad.top + innerH - t * innerH
          return (
            <g key={idx}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} stroke="#292e42" strokeDasharray={idx === 0 ? undefined : '3 4'} />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="#565f89" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {val}
              </text>
            </g>
          )
        })}

        {data.map((p, i) => {
          const val = p[metric]
          const h = maxY > 0 ? (val / maxY) * innerH : 0
          const cx = pad.left + slotW * i + slotW / 2
          const x = cx - barW / 2
          const y = pad.top + innerH - h
          const active = hoverIdx === i
          return (
            <g key={p.date} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)}>
              <rect x={pad.left + slotW * i} y={pad.top} width={slotW} height={innerH} fill="transparent" />
              <rect
                x={x}
                y={Math.min(y, pad.top + innerH - 1)}
                width={barW}
                height={Math.max(h, val > 0 ? 2 : 0)}
                rx={Math.min(4, barW / 2)}
                fill={color}
                fillOpacity={hoverIdx === null || active ? 0.9 : 0.35}
              />
              {(i % labelStep === 0 || i === data.length - 1) && (
                <text x={cx} y={height - 8} textAnchor="middle" fill="#565f89" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  {formatShortDay(p.date)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** Кольцевая диаграмма соотношения событий за период */
export function ShareDonutChart({
  messages,
  posts,
  users,
}: {
  messages: number
  posts: number
  users: number
}) {
  const total = messages + posts + users
  const items = [
    { label: 'Сообщения', value: messages, color: '#7aa2f7' },
    { label: 'Публикации', value: posts, color: '#bb9af7' },
    { label: 'Новые пользователи', value: users, color: '#7dcfff' },
  ]
  const radius = 56
  const circumference = 2 * Math.PI * radius
  let acc = 0

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative size-[148px] shrink-0">
        <svg viewBox="0 0 148 148" className="size-full -rotate-90">
          <circle cx="74" cy="74" r={radius} fill="none" stroke="#292e42" strokeWidth="14" />
          {total > 0 &&
            items.map((item) => {
              const frac = item.value / total
              const dash = frac * circumference
              const offset = -acc * circumference
              acc += frac
              if (item.value === 0) return null
              return (
                <circle
                  key={item.label}
                  cx="74"
                  cy="74"
                  r={radius}
                  fill="none"
                  stroke={item.color}
                  strokeWidth="14"
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                />
              )
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-h2 font-bold text-fg-default">{total}</span>
          <span className="font-mono text-overline text-fg-faint uppercase">событий</span>
        </div>
      </div>

      <div className="flex min-w-[180px] flex-1 flex-col gap-2.5">
        {items.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0
          return (
            <div key={item.label} className="flex items-center gap-2.5">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
              <span className="flex-1 text-label text-fg-secondary">{item.label}</span>
              <span className="font-mono text-label font-semibold text-fg-default">{item.value}</span>
              <span className="w-10 text-right font-mono text-caption text-fg-faint">{pct}%</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
