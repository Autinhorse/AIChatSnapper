// ConversationModel → HTML（只读预览，M11；后续 M13 长图也可复用）。纯函数、无 DOM，可 vitest 测。
// 文本内容一律 HTML 转义（防注入）；结构标签由本模块产出。行内复用 parseInline、公式转 Unicode 近似。

import type { Conversation, ContentBlock, ListBlock, TableBlock } from '@/shared/conversation'
import { roleLabel } from './serializers/common'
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
