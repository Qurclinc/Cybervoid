/**
 * Безопасный рендер Markdown в React-элементы (без innerHTML): заголовки, абзацы, списки, цитаты,
 * блоки кода с подсветкой TokyoNight, inline: **жирный**, *курсив*, ~~зачёркнутый~~, `код`, [ссылка](url).
 * Стили — как в Figma (Markdown · Post).
 */
import { Fragment, useState, type ReactNode } from 'react'
import { cn } from '@/shared/lib'
import { Icon } from './Icon'

type Block =
  | { type: 'h'; level: 1 | 2 | 3; text: string }
  | { type: 'p'; text: string }
  | { type: 'ul' | 'ol'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'code'; lang: string; lines: string[] }
  | { type: 'hr' }

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) { i++; continue }
    const fence = line.match(/^```\s*([\w+-]*)/)
    if (fence) {
      const code: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++])
      i++
      blocks.push({ type: 'code', lang: fence[1] || 'text', lines: code })
      continue
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/)
    if (h) { blocks.push({ type: 'h', level: Math.min(Math.max(h[1].length, 1), 3) as 1 | 2 | 3, text: h[2] }); i++; continue }
    if (/^(-{3,}|\*{3,})\s*$/.test(line)) { blocks.push({ type: 'hr' }); i++; continue }
    if (/^>\s?/.test(line)) {
      const q: string[] = []
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''))
      blocks.push({ type: 'quote', text: q.join(' ') })
      continue
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/, ''))
      blocks.push({ type: 'ul', items })
      continue
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''))
      blocks.push({ type: 'ol', items })
      continue
    }
    const p: string[] = []
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,6}\s|>|\s*[-*+]\s|\s*\d+[.)]\s|-{3,}\s*$)/.test(lines[i])) p.push(lines[i++])
    if (!p.length) p.push(lines[i++])
    blocks.push({ type: 'p', text: p.join('\n') })
  }
  return blocks
}

const SAFE_URL = /^(https?:\/\/|mailto:|\/)/i

/** Inline-разметка → элементы */
export function renderInline(text: string, keyBase = 'i'): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(~~[^~]+~~)|(\*[^*\s][^*]*\*|_[^_\s][^_]*_)|(\[[^\]]+\]\([^)\s]+\))/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    const key = `${keyBase}-${k++}`
    if (m[1]) out.push(<code key={key} className="rounded bg-bg-deep px-1 py-px font-mono text-[0.9em] text-accent-orange">{t.slice(1, -1)}</code>)
    else if (m[2]) out.push(<strong key={key} className="font-semibold text-fg-default">{renderInline(t.slice(2, -2), key)}</strong>)
    else if (m[3]) out.push(<s key={key}>{renderInline(t.slice(2, -2), key)}</s>)
    else if (m[4]) out.push(<em key={key}>{renderInline(t.slice(1, -1), key)}</em>)
    else if (m[5]) {
      const [, label, url] = t.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/) ?? []
      out.push(
        SAFE_URL.test(url) ? (
          <a key={key} href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-accent-blue underline underline-offset-2 hover:text-accent-cyan">
            {label}
          </a>
        ) : (
          label
        ),
      )
    }
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

const KEYWORDS = new Set(
  ('select from where and or order by desc asc limit insert into values create table index on join as not exists update set delete null ' +
    'def async await return if else elif for in while import from class try except raise with lambda none true false self ' +
    'const let var function export default new type interface extends implements of switch case break continue throw catch finally this').split(' '),
)

/** Подсветка строки кода цветами TokyoNight */
function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(#.*$|\/\/.*$|--.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|(\$\d+|\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w]*)|([=<>+\-*/.,:;()[\]{}!&|]+)|(\s+|.)/g
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(line))) {
    const t = m[0]
    let cls = 'text-fg-default'
    if (m[1]) cls = 'text-fg-faint italic'
    else if (m[2]) cls = 'text-accent-green'
    else if (m[3]) cls = 'text-accent-orange'
    else if (m[4]) {
      if (KEYWORDS.has(t.toLowerCase())) cls = 'text-accent-magenta'
      else if (line.slice(m.index + t.length).startsWith('(')) cls = 'text-accent-blue'
    } else if (m[5]) cls = 'text-accent-cyan'
    out.push(<span key={k++} className={cls}>{t}</span>)
    if (!t.length) break
  }
  return out
}

function CodeBlock({ lang, lines }: { lang: string; lines: string[] }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard?.writeText(lines.join('\n')).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <div className="overflow-hidden rounded-xl border border-line-subtle bg-bg-deep">
      <div className="flex items-center justify-between border-b border-line-subtle py-1.5 pr-2 pl-3.5">
        <span className="font-mono text-caption text-fg-faint">{lang}</span>
        <button type="button" onClick={copy} className="flex items-center gap-1.5 rounded-md px-2 py-1 font-mono text-caption text-fg-faint hover:text-fg-secondary">
          <Icon name={copied ? 'check' : 'file-text'} size={14} />
          {copied ? 'скопировано' : 'копировать'}
        </button>
      </div>
      <pre className="overflow-x-auto px-3.5 py-3 font-mono text-mono">
        {lines.map((l, i) => (
          <div key={i} className="flex gap-3.5">
            <span className="w-4 shrink-0 text-right text-fg-disabled select-none">{i + 1}</span>
            <code className="whitespace-pre">{l ? highlight(l) : ' '}</code>
          </div>
        ))}
      </pre>
    </div>
  )
}

/** Отрендерённый Markdown-текст поста */
export function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks = parseMarkdown(source)
  return (
    <div className={cn('flex min-w-0 flex-col gap-3 text-body-lg break-words text-fg-secondary', className)}>
      {blocks.map((b, i) => {
        const key = `b${i}`
        switch (b.type) {
          case 'h':
            return b.level === 1 ? (
              <h2 key={key} className="text-h1 font-semibold text-fg-default">{renderInline(b.text, key)}</h2>
            ) : b.level === 2 ? (
              <h3 key={key} className="text-h2 font-semibold text-fg-default">{renderInline(b.text, key)}</h3>
            ) : (
              <h4 key={key} className="text-h3 font-semibold text-fg-default">{renderInline(b.text, key)}</h4>
            )
          case 'p':
            return (
              <p key={key} className="whitespace-pre-line">
                {renderInline(b.text, key)}
              </p>
            )
          case 'ul':
          case 'ol':
            return (
              <ul key={key} className="flex flex-col gap-1.5 pl-1">
                {b.items.map((it, j) => (
                  <li key={j} className="flex gap-2.5">
                    {b.type === 'ul' ? (
                      <span className="flex h-[26px] items-center"><span className="size-[5px] rounded-[1px] bg-accent-cyan" /></span>
                    ) : (
                      <span className="font-mono text-mono leading-[26px] text-accent-magenta">{j + 1}.</span>
                    )}
                    <span className="min-w-0 flex-1">{renderInline(it, `${key}-${j}`)}</span>
                  </li>
                ))}
              </ul>
            )
          case 'quote':
            return (
              <blockquote key={key} className="flex gap-3 rounded-r-lg bg-accent-magenta/6 py-2.5 pr-3.5">
                <span className="w-[3px] shrink-0 bg-accent-magenta" />
                <span className="text-fg-muted italic">{renderInline(b.text, key)}</span>
              </blockquote>
            )
          case 'code':
            return <CodeBlock key={key} lang={b.lang} lines={b.lines} />
          case 'hr':
            return <hr key={key} className="border-line-default" />
          default:
            return <Fragment key={key} />
        }
      })}
    </div>
  )
}
