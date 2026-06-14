// 选择性导出（M7）：页面浮动工具条 + 每条消息 Shadow DOM checkbox + Shift 范围选 + MutationObserver 重注入。
// 全部页内 UI 一律挂 Shadow DOM 隔离宿主站全局 CSS（见 CLAUDE.md §四）。
// 选中态按 messageKey 存内存（与抽取期对齐）；导出走 content→SW `EXPORT`，复用现有序列化/offscreen 管线。
//
// 选中模型有两态，兼顾「默认全选含虚拟滚动未挂载消息」与「全不选」：
//   allExcept：维护 deselected 集，选中 = key ∉ deselected（默认；未挂载消息天然算选中）
//   only：维护 selected 集，选中 = key ∈ selected（「全不选」后切到此态，手动加选）
// 导出时 adapter.extract({ keep: isChecked }) 逐屏滚动采集后按 key 过滤，离屏消息同样受控。

import type { DOMAdapter } from './adapters/types'
import { messageKey } from './adapters/shared'
import type { ExportFormat } from '@/shared/serializers'
import { loadSettings, saveSettings } from '@/shared/settings'
import { t } from '@/shared/i18n'
import { conversationHasArabic } from '@/shared/cjk'

const TOOLBAR_TAG = 'aichatsnapper-toolbar'
const CHECKBOX_TAG = 'aichatsnapper-check'
const Z = 2147483600

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'pdf', label: 'PDF' },
  { value: 'docx', label: 'Word' },
  { value: 'markdown', label: 'MD' },
  { value: 'txt', label: 'TXT' },
  { value: 'json', label: 'JSON' },
]

type SelMode = 'allExcept' | 'only'

// 单例控制器。入口由 Popup「选择导出」按钮触发（SET_SELECTION_MODE），不再常驻浮动 launcher。
let controller: SelectionController | null = null

/** content script 在受支持平台调用一次：创建（但不显示）选择控制器，并跟随用户上次格式。 */
export function initSelectionUI(adapter: DOMAdapter): void {
  if (!controller) controller = new SelectionController(adapter)
  void loadSettings().then((s) => controller?.setDefaultFormat(s.lastFormat))
}

/** 进入/退出选择模式：on=true 弹出浮动面板 + 每条消息 checkbox；返回是否已激活。 */
export function setSelectionMode(on: boolean): boolean {
  if (!controller) return false
  if (on) controller.enter()
  else controller.exit()
  return on
}

class SelectionController {
  private active = false
  private mode: SelMode = 'allExcept'
  private readonly deselected = new Set<string>()
  private readonly selected = new Set<string>()
  private format: ExportFormat = 'pdf'
  private busy = false
  private status = ''

  // 已挂载消息元素 → 其 checkbox host（重注入 / 清理 / 范围选用）。
  private readonly hosts = new Map<HTMLElement, HTMLElement>()
  private orderedEls: HTMLElement[] = []
  private lastIndex = -1
  private observer: MutationObserver | null = null
  private scanTimer: ReturnType<typeof setTimeout> | null = null
  private readonly restorePos = new Map<HTMLElement, string>()
  private readonly restorePad = new Map<HTMLElement, string>()

  private toolbarHost: HTMLElement | null = null
  private root: ShadowRoot | null = null

  constructor(private readonly adapter: DOMAdapter) {}

  /** 跟随用户上次格式（Popup/设置页同步）；面板未显示时仅更新内部值。 */
  setDefaultFormat(f: ExportFormat): void {
    this.format = f
    if (this.active) this.render()
  }

  // ── 选中模型 ───────────────────────────────────────────────
  private keyOf(el: HTMLElement): string {
    return messageKey(el, this.adapter.roleOf(el))
  }
  private isChecked(key: string): boolean {
    return this.mode === 'allExcept' ? !this.deselected.has(key) : this.selected.has(key)
  }
  private setChecked(key: string, checked: boolean): void {
    if (this.mode === 'allExcept') checked ? this.deselected.delete(key) : this.deselected.add(key)
    else checked ? this.selected.add(key) : this.selected.delete(key)
  }
  private selectedCount(): number {
    return this.orderedEls.reduce((n, el) => n + (this.isChecked(this.keyOf(el)) ? 1 : 0), 0)
  }

  // ── 工具条（Shadow DOM）────────────────────────────────────
  private createToolbar(): void {
    if (this.toolbarHost) return
    this.toolbarHost = document.createElement(TOOLBAR_TAG)
    this.toolbarHost.setAttribute('style', `position:fixed; right:16px; bottom:16px; z-index:${Z + 1};`)
    this.root = this.toolbarHost.attachShadow({ mode: 'open' })
    document.body.appendChild(this.toolbarHost)
  }

  private render(): void {
    if (!this.root) return
    this.root.innerHTML = this.panelHtml()
    this.wire()
  }

  private styleTag(): string {
    return `<style>
      :host { all: initial; }
      * { box-sizing: border-box; font-family: -apple-system, system-ui, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif; }
      .panel { width:248px; background:#1f2937; color:#f3f4f6; border-radius:12px; padding:12px; box-shadow:0 8px 28px rgba(0,0,0,.35); }
      .row { display:flex; align-items:center; gap:6px; }
      .between { justify-content:space-between; }
      .title { font-size:13px; font-weight:600; }
      .count { font-size:12px; color:#fbbf24; }
      .btn { cursor:pointer; border:1px solid #374151; background:#374151; color:#e5e7eb; border-radius:7px; font-size:12px; padding:5px 8px; }
      .btn:hover { background:#4b5563; }
      .btn.ghost { background:transparent; }
      .chips { display:flex; gap:4px; margin:8px 0; }
      .chip { flex:1; text-align:center; cursor:pointer; border:none; border-radius:6px; font-size:11px; font-weight:600; padding:5px 0; background:#374151; color:#cbd5e1; }
      .chip.on { background:#ea580c; color:#fff; }
      .primary { width:100%; margin-top:4px; cursor:pointer; border:none; border-radius:8px; background:#ea580c; color:#fff;
        font-size:13px; font-weight:600; padding:8px 0; }
      .primary:hover { background:#f97316; }
      .primary:disabled { opacity:.5; cursor:default; }
      .status { margin-top:8px; font-size:11px; color:#9ca3af; line-height:1.4; }
      .x { cursor:pointer; border:none; background:transparent; color:#9ca3af; font-size:16px; line-height:1; padding:0 2px; }
    </style>`
  }

  private panelHtml(): string {
    const total = this.orderedEls.length
    const sel = this.selectedCount()
    const chips = FORMATS.map(
      (f) => `<button class="chip ${f.value === this.format ? 'on' : ''}" data-fmt="${f.value}">${f.label}</button>`,
    ).join('')
    return `${this.styleTag()}
      <div class="panel">
        <div class="row between">
          <span class="title">${escapeHtml(t('panel.title'))}</span>
          <button class="x" data-act="exit">✕</button>
        </div>
        <div class="row between" style="margin-top:8px;">
          <div class="row">
            <button class="btn" data-act="all">${escapeHtml(t('panel.selectAll'))}</button>
            <button class="btn" data-act="none">${escapeHtml(t('panel.selectNone'))}</button>
          </div>
          <span class="count">${escapeHtml(t('panel.selected', { n: sel, m: total }))}</span>
        </div>
        <div class="chips">${chips}</div>
        <button class="primary" data-act="export" ${this.busy ? 'disabled' : ''}>${escapeHtml(this.busy ? t('panel.processing') : t('panel.exportSelected', { n: sel }))}</button>
        ${this.status ? `<div class="status">${escapeHtml(this.status)}</div>` : ''}
      </div>`
  }

  private wire(): void {
    this.root?.querySelectorAll<HTMLElement>('[data-act],[data-fmt]').forEach((btn) => {
      // mousedown preventDefault：点击工具条不清空页面文字选区（CLAUDE.md §四约定）。按钮无需默认 mousedown 行为。
      btn.addEventListener('mousedown', (e) => e.preventDefault())
      btn.addEventListener('click', () => {
        const fmt = btn.getAttribute('data-fmt')
        if (fmt) {
          this.format = fmt as ExportFormat
          void saveSettings({ lastFormat: this.format }) // 与 Popup/设置页记忆同步
          this.render()
          return
        }
        switch (btn.getAttribute('data-act')) {
          case 'exit':
            this.exit()
            break
          case 'all':
            this.selectAll()
            break
          case 'none':
            this.selectNone()
            break
          case 'export':
            void this.exportSelected()
            break
        }
      })
    })
  }

  private setStatus(s: string): void {
    this.status = s
    if (this.active) this.render()
  }

  // ── 进入 / 退出选择模式（由 Popup「选择导出」经 setSelectionMode 触发）──
  enter(): void {
    this.createToolbar()
    this.active = true
    this.status = ''
    this.scan() // active → 注入 checkbox 并 render
    this.startObserver()
    this.render()
  }
  exit(): void {
    this.active = false
    this.stopObserver()
    for (const [el, host] of this.hosts) {
      host.remove()
      this.restorePosition(el)
    }
    this.hosts.clear()
    this.lastIndex = -1
    this.toolbarHost?.remove()
    this.toolbarHost = null
    this.root = null
  }

  private selectAll(): void {
    this.mode = 'allExcept'
    this.deselected.clear()
    this.selected.clear()
    this.refreshChecks()
  }
  private selectNone(): void {
    this.mode = 'only'
    this.selected.clear()
    this.deselected.clear()
    this.refreshChecks()
  }

  // ── 消息 checkbox 注入 / 重扫 ───────────────────────────────
  private scan(): void {
    this.orderedEls = Array.from(document.querySelectorAll<HTMLElement>(this.adapter.messageSelector))
    // 清理已脱离 DOM 的 host
    for (const [el, host] of this.hosts) {
      if (!el.isConnected) {
        host.remove()
        this.restorePosition(el)
        this.hosts.delete(el)
      }
    }
    if (this.active) this.orderedEls.forEach((el) => this.injectCheckbox(el))
    if (this.active) this.render() // 刷新计数
  }

  private injectCheckbox(el: HTMLElement): void {
    if (this.hosts.has(el)) return
    const key = this.keyOf(el)
    const host = document.createElement(CHECKBOX_TAG)
    // checkbox 放消息元素【内部左边距】里——既不压文字、又不会被裁：
    //  ❌ 内嵌左上角(left:6)：AI 回答文字从左上角起排 → 盖住首行文字（ChatGPT 实测）。
    //  ❌ 负偏移到外缘(left:-30)：Claude 用户气泡/响应容器有裁剪或定位上下文 → checkbox 被裁只露一条边、
    //     右对齐用户气泡里干脆看不到（用户实测）。
    //  ✅ 临时给 el 撑出左 padding（让正文右移），checkbox 落在新让出的空白带——在 el 的 padding box 内，
    //     绝对定位相对 padding 边，永不被裁；正文已右移，永不被盖。padding 退出时还原（同 position 套路）。
    host.setAttribute('style', `position:absolute; top:4px; left:5px; z-index:${Z}; width:22px; height:22px;`)
    const sr = host.attachShadow({ mode: 'open' })
    sr.innerHTML = `<style>
      label { display:flex; align-items:center; justify-content:center; width:22px; height:22px; border-radius:6px;
        background:rgba(234,88,12,.12); border:1px solid rgba(234,88,12,.6); cursor:pointer; backdrop-filter:blur(2px); }
      input { width:15px; height:15px; accent-color:#ea580c; cursor:pointer; margin:0; }
    </style><label><input type="checkbox"></label>`
    const input = sr.querySelector('input') as HTMLInputElement
    input.checked = this.isChecked(key)
    input.addEventListener('click', (e) => this.onCheckboxClick(el, input, e))

    // 绝对定位需要消息元素是定位上下文；static 时临时设 relative。同时让出左内边距给 checkbox（不压文字）。
    let pos = ''
    let padLeft = 0
    try {
      const cs = getComputedStyle(el)
      pos = cs.position
      padLeft = parseFloat(cs.paddingLeft) || 0
    } catch {
      /* jsdom 无 getComputedStyle */
    }
    if (pos === 'static' || pos === '') {
      this.restorePos.set(el, el.style.position)
      el.style.position = 'relative'
    }
    if (padLeft < 32) {
      this.restorePad.set(el, el.style.paddingLeft)
      el.style.paddingLeft = '32px'
    }
    el.appendChild(host)
    this.hosts.set(el, host)
  }

  private restorePosition(el: HTMLElement): void {
    if (this.restorePos.has(el)) {
      el.style.position = this.restorePos.get(el)!
      this.restorePos.delete(el)
    }
    if (this.restorePad.has(el)) {
      el.style.paddingLeft = this.restorePad.get(el)!
      this.restorePad.delete(el)
    }
  }

  private onCheckboxClick(el: HTMLElement, input: HTMLInputElement, e: MouseEvent): void {
    e.stopPropagation() // 别让宿主页处理这次点击
    const checked = input.checked // click 后已是新态
    const index = this.orderedEls.indexOf(el)
    if (e.shiftKey && this.lastIndex >= 0 && index >= 0) {
      // Shift 范围选：把 [lastIndex, index] 区间全部设为本次点击的新态。
      const [a, b] = this.lastIndex < index ? [this.lastIndex, index] : [index, this.lastIndex]
      for (let i = a; i <= b; i++) {
        const e2 = this.orderedEls[i]
        this.setChecked(this.keyOf(e2), checked)
        const inp = this.hosts.get(e2)?.shadowRoot?.querySelector('input') as HTMLInputElement | null
        if (inp) inp.checked = checked
      }
    } else {
      this.setChecked(this.keyOf(el), checked)
    }
    if (index >= 0) this.lastIndex = index
    this.render() // 更新计数
  }

  private refreshChecks(): void {
    for (const [el, host] of this.hosts) {
      const inp = host.shadowRoot?.querySelector('input') as HTMLInputElement | null
      if (inp) inp.checked = this.isChecked(this.keyOf(el))
    }
    this.render()
  }

  // ── MutationObserver：虚拟滚动 / 流式渲染动态进出 DOM 的消息重注入 ──
  private startObserver(): void {
    this.observer = new MutationObserver(() => this.scheduleScan())
    this.observer.observe(document.body, { childList: true, subtree: true })
  }
  private stopObserver(): void {
    this.observer?.disconnect()
    this.observer = null
    if (this.scanTimer) {
      clearTimeout(this.scanTimer)
      this.scanTimer = null
    }
  }
  private scheduleScan(): void {
    if (this.scanTimer) return
    this.scanTimer = setTimeout(() => {
      this.scanTimer = null
      if (this.active) this.scan()
    }, 200)
  }

  // ── 导出选中 ────────────────────────────────────────────────
  private async exportSelected(): Promise<void> {
    if (this.busy) return
    this.busy = true
    this.setStatus(t('panel.extracting'))
    try {
      const { includeThinking } = await loadSettings()
      const conv = await this.adapter.extract({ keep: (k) => this.isChecked(k), includeThinking })
      if (conv.messages.length === 0) {
        this.busy = false
        this.setStatus(t('panel.noSelection'))
        return
      }
      // 图片内联在 SW（EXPORT 处理时统一做）——content fetch 受 CORS 限制，见 background/inline-images。
      // 阿语 PDF 暂不支持 → 友好拦截。
      if (this.format === 'pdf' && conversationHasArabic(conv)) {
        this.busy = false
        this.setStatus(t('common.arabicPdfUnsupported'))
        return
      }
      this.setStatus(t('panel.exportingN', { n: conv.messages.length }))
      const res = await sendExport(conv, this.format)
      this.busy = false
      this.setStatus(
        res.ok
          ? t('panel.exportedN', { n: conv.messages.length, file: res.filename })
          : t('panel.exportError', { msg: res.message }),
      )
    } catch (e) {
      this.busy = false
      this.setStatus(t('panel.exportError', { msg: e instanceof Error ? e.message : String(e) }))
    }
  }
}

/** content→SW 导出，收敛错误 + 检查 lastError（CLAUDE.md §五）。 */
async function sendExport(
  conv: unknown,
  format: ExportFormat,
): Promise<{ ok: boolean; filename?: string; message?: string }> {
  try {
    const res = (await chrome.runtime.sendMessage({ type: 'EXPORT', conversation: conv, format })) as
      | { type: 'EXPORTED'; filename: string }
      | { type: 'ERROR'; message: string }
      | undefined
    if (res?.type === 'EXPORTED') return { ok: true, filename: res.filename }
    return { ok: false, message: res?.type === 'ERROR' ? res.message : '未知错误' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
}
