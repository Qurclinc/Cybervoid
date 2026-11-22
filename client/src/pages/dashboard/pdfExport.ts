import type { DashboardStatistics } from '@/shared/api'
import { formatShortDay } from './charts'

/**
 * Генерация PDF-отчёта статистики на стороне клиента без внешних библиотек:
 * 1) Отрисовываем страницы A4 (1240×1754 px ≈ 150 DPI) на HTML5 Canvas с полной поддержкой кириллицы,
 *    карточками метрик, графиком и таблицей детализации по дням.
 * 2) Упаковываем JPEG-страницы в валидный бинарный документ PDF 1.4 и скачиваем файл.
 */

const PAGE_W = 1240
const PAGE_H = 1754
const PDF_W_PT = 595.28
const PDF_H_PT = 841.89

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1]
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

function buildPdfFromJpegs(pages: Uint8Array[]): Blob {
  const enc = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let pos = 0

  const pushStr = (s: string) => {
    const b = enc.encode(s)
    chunks.push(b)
    pos += b.length
  }
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b)
    pos += b.length
  }

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n')

  // Объекты:
  // 1: Catalog
  // 2: Pages
  // Для каждой страницы i (0..n-1):
  //   pageObj = 3 + i*3
  //   imgObj  = 4 + i*3
  //   cntObj  = 5 + i*3
  const pageIds: number[] = []
  for (let i = 0; i < pages.length; i++) pageIds.push(3 + i * 3)

  const startObj = (id: number) => {
    offsets[id] = pos
    pushStr(`${id} 0 obj\n`)
  }

  startObj(1)
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  startObj(2)
  pushStr(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`)

  pages.forEach((jpeg, i) => {
    const pageId = 3 + i * 3
    const imgId = 4 + i * 3
    const cntId = 5 + i * 3

    startObj(pageId)
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_W_PT} ${PDF_H_PT}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>\nendobj\n`,
    )

    startObj(imgId)
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${PAGE_W} /Height ${PAGE_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    )
    pushBytes(jpeg)
    pushStr('\nendstream\nendobj\n')

    const content = `q\n${PDF_W_PT} 0 0 ${PDF_H_PT} 0 0 cm\n/Im0 Do\nQ\n`
    startObj(cntId)
    pushStr(`<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`)
  })

  const totalObjs = 2 + pages.length * 3
  const xrefPos = pos
  pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`)
  for (let id = 1; id <= totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  }
  pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`)

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function createPageCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = PAGE_W
  canvas.height = PAGE_H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)
  return [canvas, ctx]
}

function drawFooter(ctx: CanvasRenderingContext2D, pageNum: number, totalPages: number) {
  ctx.fillStyle = '#e5e7eb'
  ctx.fillRect(72, PAGE_H - 76, PAGE_W - 144, 1)
  ctx.fillStyle = '#6b7280'
  ctx.font = '18px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('Cybervoid · Административный отчёт', 72, PAGE_H - 44)
  ctx.textAlign = 'right'
  ctx.fillText(`Страница ${pageNum} из ${totalPages}`, PAGE_W - 72, PAGE_H - 44)
  ctx.textAlign = 'left'
}

export function exportStatisticsPdf(stats: DashboardStatistics, adminLabel: string) {
  const fromDay = stats.date_from.slice(0, 10)
  const toDay = stats.date_to.slice(0, 10)
  const nowStr = new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())

  const firstPageRows = 14
  const nextPageRows = 32
  const remaining = Math.max(0, stats.daily.length - firstPageRows)
  const totalPages = 1 + Math.ceil(remaining / nextPageRows)

  const pages: Uint8Array[] = []

  // --- Страница 1: Шапка, KPI, график, начало таблицы ---
  const [c1, ctx] = createPageCanvas()
  const M = 72
  const W = PAGE_W - M * 2

  // Шапка
  ctx.fillStyle = '#1a1b26'
  roundRect(ctx, M, 60, W, 132, 16)
  ctx.fill()

  ctx.fillStyle = '#7aa2f7'
  ctx.font = 'bold 20px monospace'
  ctx.fillText('// CYBERVOID · ADMIN ANALYTICS', M + 32, 104)

  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif'
  ctx.fillText('Статистика активности платформы', M + 32, 148)

  ctx.fillStyle = '#a9b1d6'
  ctx.font = '18px monospace'
  ctx.textAlign = 'right'
  ctx.fillText(`Период: ${fromDay} — ${toDay}`, M + W - 32, 104)
  ctx.fillText(`Сформирован: ${nowStr}`, M + W - 32, 134)
  ctx.fillText(`Администратор: ${adminLabel}`, M + W - 32, 164)
  ctx.textAlign = 'left'

  // KPI-карточки (4 шт.)
  const kpis = [
    { label: 'НАПИСАНО СООБЩЕНИЙ', value: String(stats.totals.messages_count), sub: `в среднем ${stats.totals.avg_messages_per_day} / день`, color: '#3b66d4' },
    { label: 'ОПУБЛИКОВАНО ЗАПИСЕЙ', value: String(stats.totals.posts_count), sub: `в среднем ${stats.totals.avg_posts_per_day} / день`, color: '#8b5cf6' },
    { label: 'НОВЫХ ПОЛЬЗОВАТЕЛЕЙ', value: String(stats.totals.new_users_count), sub: `всего в системе: ${stats.totals.total_users_count}`, color: '#0ea5e9' },
    { label: 'АКТИВНЫХ ЧАТОВ', value: String(stats.totals.active_chats_count), sub: 'с сообщениями за период', color: '#16a34a' },
  ]
  const gap = 20
  const cardW = (W - gap * 3) / 4
  const cardY = 220
  kpis.forEach((k, i) => {
    const x = M + i * (cardW + gap)
    ctx.fillStyle = '#f8fafc'
    ctx.strokeStyle = '#e2e8f0'
    ctx.lineWidth = 2
    roundRect(ctx, x, cardY, cardW, 130, 12)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = k.color
    ctx.fillRect(x, cardY + 14, 5, 102)

    ctx.fillStyle = '#64748b'
    ctx.font = 'bold 14px monospace'
    ctx.fillText(k.label, x + 20, cardY + 36)

    ctx.fillStyle = '#0f172a'
    ctx.font = 'bold 40px monospace'
    ctx.fillText(k.value, x + 20, cardY + 86)

    ctx.fillStyle = '#64748b'
    ctx.font = '15px system-ui, -apple-system, sans-serif'
    ctx.fillText(k.sub, x + 20, cardY + 114)
  })

  // График активности (сообщения и записи по дням)
  const chartBoxY = 380
  const chartBoxH = 380
  ctx.fillStyle = '#f8fafc'
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = 2
  roundRect(ctx, M, chartBoxY, W, chartBoxH, 14)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#0f172a'
  ctx.font = 'bold 22px system-ui, -apple-system, sans-serif'
  ctx.fillText('Динамика сообщений и публикаций по дням', M + 28, chartBoxY + 42)

  // Легенда
  ctx.fillStyle = '#3b66d4'
  ctx.fillRect(M + W - 340, chartBoxY + 28, 16, 16)
  ctx.fillStyle = '#334155'
  ctx.font = '16px system-ui, -apple-system, sans-serif'
  ctx.fillText('Сообщения', M + W - 316, chartBoxY + 42)

  ctx.fillStyle = '#8b5cf6'
  ctx.fillRect(M + W - 180, chartBoxY + 28, 16, 16)
  ctx.fillStyle = '#334155'
  ctx.fillText('Записи', M + W - 156, chartBoxY + 42)

  const plotX = M + 74
  const plotY = chartBoxY + 74
  const plotW = W - 108
  const plotH = chartBoxH - 134
  const maxVal = Math.max(4, ...stats.daily.map((d) => Math.max(d.messages, d.posts)))

  // Сетка
  ctx.font = '14px monospace'
  for (let i = 0; i <= 4; i++) {
    const t = i / 4
    const y = plotY + plotH - t * plotH
    ctx.strokeStyle = i === 0 ? '#cbd5e1' : '#e2e8f0'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(plotX, y)
    ctx.lineTo(plotX + plotW, y)
    ctx.stroke()
    ctx.fillStyle = '#64748b'
    ctx.textAlign = 'right'
    ctx.fillText(String(Math.round(maxVal * t)), plotX - 12, y + 5)
  }
  ctx.textAlign = 'left'

  const n = stats.daily.length
  const xAt = (idx: number) => (n <= 1 ? plotX + plotW / 2 : plotX + (idx / (n - 1)) * plotW)
  const yAt = (v: number) => plotY + plotH - (v / maxVal) * plotH

  // Столбцы сообщений (полупрозрачные) + линия сообщений + линия записей
  const slot = n > 0 ? plotW / n : plotW
  const barW = Math.max(3, Math.min(18, slot * 0.45))
  stats.daily.forEach((d, i) => {
    const bh = (d.messages / maxVal) * plotH
    const cx = xAt(i)
    ctx.fillStyle = 'rgba(59, 102, 212, 0.22)'
    ctx.fillRect(cx - barW / 2, plotY + plotH - bh, barW, bh)
  })

  const drawLine = (key: 'messages' | 'posts', color: string) => {
    if (!n) return
    ctx.strokeStyle = color
    ctx.lineWidth = 3.2
    ctx.beginPath()
    stats.daily.forEach((d, i) => {
      const x = xAt(i)
      const y = yAt(d[key])
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.stroke()
  }
  drawLine('messages', '#3b66d4')
  drawLine('posts', '#8b5cf6')

  // Подписи X
  const step = Math.max(1, Math.ceil(n / 10))
  ctx.fillStyle = '#64748b'
  ctx.font = '14px monospace'
  ctx.textAlign = 'center'
  stats.daily.forEach((d, i) => {
    if (i % step === 0 || i === n - 1) {
      ctx.fillText(formatShortDay(d.date), xAt(i), plotY + plotH + 26)
    }
  })
  ctx.textAlign = 'left'

  // Таблица детализации (часть 1)
  const drawTable = (
    c: CanvasRenderingContext2D,
    rows: typeof stats.daily,
    startY: number,
    title: string,
  ) => {
    c.fillStyle = '#0f172a'
    c.font = 'bold 22px system-ui, -apple-system, sans-serif'
    c.fillText(title, M, startY)

    const headY = startY + 20
    const rowH = 44
    c.fillStyle = '#1a1b26'
    roundRect(c, M, headY, W, rowH, 8)
    c.fill()

    const cols = [M + 24, M + 360, M + 620, M + 880]
    c.fillStyle = '#ffffff'
    c.font = 'bold 16px monospace'
    c.fillText('ДАТА', cols[0], headY + 28)
    c.fillText('СООБЩЕНИЯ', cols[1], headY + 28)
    c.fillText('ПУБЛИКАЦИИ', cols[2], headY + 28)
    c.fillText('НОВЫЕ ПОЛЬЗОВАТЕЛИ', cols[3], headY + 28)

    rows.forEach((r, idx) => {
      const ry = headY + rowH + idx * rowH
      c.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc'
      c.fillRect(M, ry, W, rowH)
      c.strokeStyle = '#e2e8f0'
      c.lineWidth = 1
      c.beginPath()
      c.moveTo(M, ry + rowH)
      c.lineTo(M + W, ry + rowH)
      c.stroke()

      c.fillStyle = '#1e293b'
      c.font = '17px monospace'
      c.fillText(r.date, cols[0], ry + 28)
      c.fillStyle = '#3b66d4'
      c.fillText(String(r.messages), cols[1], ry + 28)
      c.fillStyle = '#8b5cf6'
      c.fillText(String(r.posts), cols[2], ry + 28)
      c.fillStyle = '#0284c7'
      c.fillText(String(r.users), cols[3], ry + 28)
    })
  }

  drawTable(ctx, stats.daily.slice(0, firstPageRows), 806, 'Детализация по дням')
  drawFooter(ctx, 1, totalPages)
  pages.push(dataUrlToBytes(c1.toDataURL('image/jpeg', 0.92)))

  // Дополнительные страницы таблицы при длинных периодах
  let offset = firstPageRows
  let pageNum = 2
  while (offset < stats.daily.length) {
    const [cn, ctxN] = createPageCanvas()
    drawTable(
      ctxN,
      stats.daily.slice(offset, offset + nextPageRows),
      90,
      `Детализация по дням (продолжение · ${fromDay} — ${toDay})`,
    )
    drawFooter(ctxN, pageNum, totalPages)
    pages.push(dataUrlToBytes(cn.toDataURL('image/jpeg', 0.92)))
    offset += nextPageRows
    pageNum += 1
  }

  const pdfBlob = buildPdfFromJpegs(pages)
  const url = URL.createObjectURL(pdfBlob)
  const a = document.createElement('a')
  a.href = url
  a.download = `cybervoid-stats-${fromDay}_${toDay}.pdf`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
