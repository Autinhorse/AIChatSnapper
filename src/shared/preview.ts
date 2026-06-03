// ConversationModel → HTML（只读预览，M11；后续 M13 长图也可复用）。纯函数、无 DOM，可 vitest 测。
// 文本内容一律 HTML 转义（防注入）；结构标签由本模块产出。行内复用 parseInline、公式转 Unicode 近似。

import type { Conversation, ContentBlock, ListBlock, TableBlock } from '@/shared/conversation'
import { platformName, roleLabel } from './serializers/common'
import { parseInline } from './inline'
import { latexToUnicode } from './latex-unicode'

export function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
}

function inlineHtml(text: string): string {
  return parseInline(text)
    .map((r) => {
      const t = esc(r.math ? latexToUnicode(r.text) : r.text)
      if (r.link) return `<a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${t}</a>`
      let h = t
      if (r.code) h = `<code>${h}</code>`
      if (r.bold) h = `<strong>${h}</strong>`
      if (r.italic || r.math) h = `<em>${h}</em>`
      return h
    })
    .join('')
}

function listHtml(list: ListBlock): string {
  const items = list.items
    .map((it) => `<li>${inlineHtml(it.text)}${it.sublist ? listHtml(it.sublist) : ''}</li>`)
    .join('')
  return list.ordered ? `<ol>${items}</ol>` : `<ul>${items}</ul>`
}

function tableHtml(t: TableBlock): string {
  const cols = Math.max(t.headers.length, ...t.rows.map((r) => r.length), 1)
  const pad = (a: string[]): string[] => {
    const c = a.slice()
    while (c.length < cols) c.push('')
    return c
  }
  const head = t.headers.length
    ? `<thead><tr>${pad(t.headers).map((h) => `<th>${inlineHtml(h)}</th>`).join('')}</tr></thead>`
    : ''
  const rows = t.rows.map((r) => `<tr>${pad(r).map((c) => `<td>${inlineHtml(c)}</td>`).join('')}</tr>`).join('')
  return `<table>${head}<tbody>${rows}</tbody></table>`
}

function blockHtml(b: ContentBlock): string {
  switch (b.type) {
    case 'paragraph':
      return `<p>${inlineHtml(b.text)}</p>`
    case 'heading':
      return `<h${b.level}>${inlineHtml(b.text)}</h${b.level}>`
    case 'code':
      return `<pre data-lang="${esc(b.language ?? '')}"><code>${esc(b.code)}</code></pre>`
    case 'list':
      return listHtml(b)
    case 'quote':
      return `<blockquote>${b.blocks.map(blockHtml).join('')}</blockquote>`
    case 'table':
      return tableHtml(b)
    case 'image':
      return `<figure><img src="${esc(b.src)}" alt="${esc(b.alt)}" loading="lazy"/></figure>`
    case 'math':
      return `<p class="math"><em>${esc(latexToUnicode(b.latex))}</em></p>`
    case 'svg':
      // 预览页直接渲染矢量（SVG 源已在抽取时清洗去 script/事件处理器）。
      return `<figure class="svg">${b.svg}</figure>`
    case 'thinking':
      return `<details class="thinking"><summary>思考过程</summary>${b.blocks.map(blockHtml).join('')}</details>`
    case 'html':
      return `<p>${esc(b.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())}</p>`
  }
}

/** 渲染消息正文 HTML（不含页面外壳；预览页/长图自行包样式）。 */
export function previewBodyHtml(conv: Conversation): string {
  return conv.messages
    .map((m) => {
      const role = `<div class="role role-${m.role}">${esc(roleLabel(m.role))}</div>`
      return `<section class="msg">${role}${m.content.map(blockHtml).join('')}</section>`
    })
    .join('')
}

export interface CardOptions {
  /** 卡片宽度(px)，默认 720。 */
  width?: number
  /** 深浅主题，默认 light。 */
  theme?: 'light' | 'dark'
  /** 免费版品牌署名行，默认显示。 */
  branding?: boolean
}

/**
 * 自包含「分享卡片」HTML（含内联 <style>，可直接喂 html2canvas/长图，M13）。纯函数、文本已转义。
 * 复用 previewBodyHtml；头部标题/来源/时间 + 可选前言 + 正文 + 免费版署名。
 */
export function buildCardHtml(conv: Conversation, opts: CardOptions = {}): string {
  const width = opts.width ?? 720
  const dark = opts.theme === 'dark'
  const bg = dark ? '#0b1220' : '#ffffff'
  const fg = dark ? '#e5e7eb' : '#1f2937'
  const muted = dark ? '#9ca3af' : '#6b7280'
  const rule = dark ? '#374151' : '#e5e7eb'
  const codeBg = dark ? '#1f2937' : '#f3f4f6'
  const preface = conv.preface?.trim()
    ? `<div class="card-preface">${conv.preface.trim().split(/\n{2,}/).map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('')}</div>`
    : ''
  const brand = opts.branding === false ? '' : `<div class="card-foot">AI Chat Snapper · browserextensions.co/aichatsnapper</div>`
  return `<div class="ai-card" style="width:${width}px;background:${bg};color:${fg}">
    <style>
      .ai-card{box-sizing:border-box;padding:28px 32px;font-family:-apple-system,system-ui,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;font-size:15px;line-height:1.65}
      .ai-card *{box-sizing:border-box}
      .ai-card .card-title{font-size:22px;font-weight:700;margin:0 0 4px}
      .ai-card .card-meta{font-size:12px;color:${muted};margin:0}
      .ai-card .card-preface{font-style:italic;color:${muted};margin:12px 0}
      .ai-card hr{border:none;border-top:1px solid ${rule};margin:16px 0}
      .ai-card .role{font-weight:600;margin:18px 0 6px}
      .ai-card .role-user{color:${dark ? '#34d399' : '#047857'}}
      .ai-card .role-assistant{color:${dark ? '#93c5fd' : '#1d4ed8'}}
      .ai-card .msg+.msg{border-top:1px solid ${rule};padding-top:4px}
      .ai-card p{margin:.5em 0}
      .ai-card h1,.ai-card h2,.ai-card h3,.ai-card h4{font-weight:700;margin:.7em 0 .35em}
      .ai-card pre{background:${codeBg};border-radius:8px;padding:12px 14px;overflow:hidden;white-space:pre-wrap;word-break:break-word;font-size:13px}
      .ai-card code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}
      .ai-card :not(pre)>code{background:${codeBg};color:${dark ? '#fca5a5' : '#b91c1c'};padding:.1em .3em;border-radius:4px}
      .ai-card ul,.ai-card ol{margin:.5em 0 .5em 1.4em}
      .ai-card ul{list-style:disc}.ai-card ol{list-style:decimal}
      .ai-card blockquote{border-left:3px solid ${rule};padding-left:.75em;color:${muted};margin:.5em 0}
      .ai-card table{border-collapse:collapse;margin:.5em 0;font-size:.9em}
      .ai-card th,.ai-card td{border:1px solid ${rule};padding:.3em .6em}
      .ai-card img{max-width:100%;border-radius:6px}
      .ai-card details{background:${codeBg};border:1px solid ${rule};border-radius:8px;padding:.5em .75em;margin:.5em 0;color:${muted}}
      .ai-card .card-foot{margin-top:20px;padding-top:12px;border-top:1px solid ${rule};font-size:11px;color:${muted};text-align:center}
    </style>
    <div class="card-title">${esc(conv.title)}</div>
    <p class="card-meta">${esc(platformName(conv.platform))} · ${esc(conv.capturedAt)}</p>
    ${preface}
    <hr/>
    <div class="card-body">${previewBodyHtml(conv)}</div>
    ${brand}
  </div>`
}
