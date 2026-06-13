// 生成「插件界面文案参考」文档——给官网 howTo 对照用，确保网页说明与插件实际文案一字不差。
// 数据源：src/shared/i18n/messages.ts（四处 UI 的全部文案都来自这里）。
// 产出三份（10 语对照表）：
//   docs/settings-reference.md  ← 设置页  src/options/App.vue
//   docs/popup-reference.md     ← 弹窗    src/popup/App.vue
//   docs/preview-reference.md   ← 预览页  src/preview/App.vue
// 用法：node scripts/gen-settings-doc.mjs   （改了 i18n 文案后重跑即可同步）

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { transform } from 'esbuild'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')

// 1) 用 esbuild 把 messages.ts 转成 JS，剥掉类型后动态导入，拿到运行时真实文案对象。
const src = readFileSync(resolve(root, 'src/shared/i18n/messages.ts'), 'utf8')
const { code } = await transform(src, { loader: 'ts', format: 'esm' })
const dataUrl = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
const { messages } = await import(dataUrl)

// 2) 语言展示顺序（设置页下拉顺序；en/zh 置顶便于对照）。
const LOCALES = [
  ['en', 'English'],
  ['zh', '简体中文'],
  ['ar', 'العربية'],
  ['ja', '日本語'],
  ['ko', '한국어'],
  ['es', 'Español'],
  ['fr', 'Français'],
  ['de', 'Deutsch'],
  ['pt', 'Português'],
  ['ru', 'Русский'],
]

// 取某 key（'options.title' 形式）在某语言下的字符串。
const val = (loc, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), messages[loc])

// 通用渲染：把一个「页面定义」渲染成 Markdown 并写文件。
function renderPage({ file, title, source, intro, sections }) {
  const lines = []
  lines.push(`# ${title}`)
  lines.push('')
  lines.push('> 自动生成，请勿手改。数据源：`src/shared/i18n/messages.ts`。改了插件文案后运行 `node scripts/gen-settings-doc.mjs` 重新生成。')
  lines.push('> 用途：做官网 howTo 时对照本文件，确保网页说明与插件界面一字不差。')
  lines.push(`> 界面源码：\`${source}\`。区块顺序与页面从上到下一致。`)
  lines.push('')
  lines.push('插值变量含义：`{n}/{m}` 数量、`{file}` 文件名、`{name}` Notion 工作区名、`{title}` 标题、`{hosts}` 图片域名。')
  if (intro) {
    lines.push('')
    lines.push(intro)
  }
  lines.push('')

  let tables = 0
  for (const sec of sections) {
    lines.push(`## ${sec.heading}`)
    lines.push('')
    for (const item of sec.items) {
      if (item.note) {
        lines.push(`- 📌 ${item.note}`)
        lines.push('')
        continue
      }
      const en = val('en', item.key)
      if (en === undefined) {
        lines.push(`> ⚠ 缺失 key: \`${item.key}\``)
        lines.push('')
        continue
      }
      tables++
      lines.push(`### \`${item.key}\`${item.role ? ` — ${item.role}` : ''}`)
      lines.push('')
      lines.push('| 语言 | 文案 |')
      lines.push('| --- | --- |')
      for (const [loc, name] of LOCALES) {
        const v = val(loc, item.key)
        const cell = (v === undefined ? '（缺失，回退英文）' : String(v)).replace(/\|/g, '\\|').replace(/\n/g, ' ')
        lines.push(`| ${name} (${loc}) | ${cell} |`)
      }
      lines.push('')
    }
  }

  const out = resolve(root, file)
  writeFileSync(out, lines.join('\n'), 'utf8')
  console.log(`✓ ${file}  （${sections.length} 区块 / ${tables} 表）`)
}

// ============================ 设置页 ============================
renderPage({
  file: 'docs/settings-reference.md',
  title: '设置页文案参考（10 语）— Settings page reference',
  source: 'src/options/App.vue',
  sections: [
    {
      heading: '① 语言 Language',
      items: [
        { key: 'options.language', role: '区块标题' },
        { key: 'options.languageAuto', role: '下拉选项（跟随系统）' },
        { note: '其余下拉项为各语言自称：English / 简体中文 / العربية / 日本語 / 한국어 / Español / Français / Deutsch / Português / Русский（不翻译）。' },
      ],
    },
    {
      heading: '② 文件名模板 Filename template',
      items: [
        { key: 'options.filenameTemplate', role: '区块标题' },
        { key: 'options.filenameTemplateHint', role: '说明' },
        { key: 'options.previewLabel', role: '预览标签' },
        { note: '可插入变量：{title} {platform} {date} {time} {model}（按钮插入到输入框，导出时替换）。占位输入 {title}。' },
      ],
    },
    {
      heading: '③ 默认导出格式 Default export format',
      items: [
        { key: 'options.defaultFormat', role: '区块标题' },
        { note: '格式按钮文案为硬编码、不翻译：PDF / Word / PNG / Markdown / TXT / JSON（扩展名 pdf/docx/png/md/txt/json）。' },
      ],
    },
    {
      heading: '④ 下载子文件夹 Download subfolder',
      items: [
        { key: 'options.subdir', role: '区块标题' },
        { key: 'options.subdirHint', role: '说明' },
        { note: '默认值 / 占位：AIChatSnapper（相对浏览器下载目录，留空则用默认）。' },
      ],
    },
    {
      heading: '⑤ PDF 自定义 PDF customization',
      items: [
        { key: 'options.pdfCustom', role: '区块标题' },
        { key: 'options.pageSize', role: '行标签' },
        { note: '页大小按钮：A4 / Letter（硬编码不翻译）。' },
        { key: 'options.margin', role: '行标签' },
        { key: 'options.marginNarrow', role: '页边距选项' },
        { key: 'options.marginNormal', role: '页边距选项' },
        { key: 'options.marginWide', role: '页边距选项' },
        { key: 'options.theme', role: '行标签' },
        { key: 'options.themeLight', role: '主题选项' },
        { key: 'options.themeDark', role: '主题选项' },
        { key: 'options.fontSize', role: '行标签（后接「 {n}pt」，滑块 8–16pt，默认 10）' },
        { key: 'options.toc', role: '复选框（默认关）' },
        { key: 'options.headerMeta', role: '复选框（默认开）' },
      ],
    },
    {
      heading: '⑥ 导出思考过程 Thinking / reasoning',
      items: [
        { key: 'options.includeThinking', role: '复选框标题（默认关）' },
        { key: 'options.includeThinkingHint', role: '说明' },
      ],
    },
    {
      heading: '⑦ Notion 集成 Notion integration',
      items: [
        { key: 'notion.title', role: '区块标题' },
        { key: 'notion.tokenHint', role: '说明' },
        { key: 'notion.tokenLabel', role: '输入标签（密码框，占位 ntn_…）' },
        { key: 'notion.test', role: '按钮' },
        { key: 'notion.loadPages', role: '按钮' },
        { key: 'notion.parentLabel', role: '标签（目标父页面）' },
        { key: 'notion.parentManual', role: '输入占位（或粘贴页面 URL/ID）' },
        { key: 'notion.parentSet', role: '已选父页面提示（{title}）' },
        { key: 'notion.connected', role: '连接成功提示（{name}）' },
      ],
    },
    {
      heading: '⑧ Obsidian',
      items: [
        { key: 'obsidian.vaultLabel', role: '区块标题（输入标签，占位 My Vault）' },
        { key: 'obsidian.vaultHint', role: '说明' },
      ],
    },
    {
      heading: '⑨ 反馈与帮助 Feedback & help',
      items: [
        { key: 'feedback.title', role: '区块标题' },
        { key: 'feedback.hint', role: '说明' },
        { key: 'feedback.suggest', role: '按钮' },
        { key: 'feedback.reportBug', role: '按钮' },
      ],
    },
    {
      heading: '⑩ 顶栏 / 通用 Top bar & misc',
      items: [
        { key: 'options.title', role: '页面标题（显示为「AI Chat Snapper · {title}」）' },
        { key: 'options.saved', role: '保存成功提示' },
        { key: 'options.resetDefaults', role: '底部「恢复默认」链接' },
      ],
    },
  ],
})

// ============================ 弹窗 Popup ============================
renderPage({
  file: 'docs/popup-reference.md',
  title: '弹窗文案参考（10 语）— Popup reference',
  source: 'src/popup/App.vue',
  intro: '> 弹窗是点击工具栏图标后的主面板（深色 320px）。顶部标题「AI Chat Snapper」+ 版本号为硬编码，不翻译。',
  sections: [
    {
      heading: '① 顶部 Header',
      items: [
        { key: 'common.tagline', role: '副标题（显示为「v{版本} · {tagline}」）' },
        { note: '主标题「AI Chat Snapper」与版本号「v0.x.x」硬编码，不翻译。' },
      ],
    },
    {
      heading: '② 平台状态 Platform status',
      items: [
        { key: 'popup.currentPlatform', role: '标签（当前平台）' },
        { key: 'popup.detecting', role: '检测中占位' },
        { key: 'common.platformUnknown', role: '未识别平台时显示' },
        { key: 'popup.notSupportedPage', role: '非支持页面提示' },
        { note: '已识别平台名为硬编码、不翻译：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral / 通义千问。' },
      ],
    },
    {
      heading: '③ 格式选择 Format buttons',
      items: [
        { note: '⚠ 弹窗格式按钮用缩写、不翻译：PDF / Word / PNG / MD / TXT / JSON（注意此处是「MD」，设置页与预览页是「Markdown」全称）。' },
      ],
    },
    {
      heading: '④ 操作按钮 Action buttons',
      items: [
        { key: 'popup.exportAll', role: '主按钮（导出整段对话）' },
        { key: 'common.exporting', role: '导出进行中（按钮文字临时替换为此）' },
        { key: 'popup.previewExport', role: '按钮（导出前预览编辑）' },
        { key: 'popup.selectiveExport', role: '按钮（选择性导出/挑消息）' },
        { key: 'notion.exportTo', role: '按钮（导出到 Notion，仅配置后显示）' },
        { key: 'gdocs.exportTo', role: '按钮（导出到 Google Docs）' },
        { key: 'obsidian.exportTo', role: '按钮（导出到 Obsidian）' },
        { key: 'common.redetect', role: '链接（重新检测）' },
        { key: 'common.settings', role: '链接（设置）' },
        { key: 'feedback.suggest', role: '底栏链接（建议功能）' },
        { key: 'feedback.reportBug', role: '底栏链接（报告问题）' },
      ],
    },
    {
      heading: '⑤ 图片权限预说明弹框 Image-permission prime',
      items: [
        { key: 'popup.imagePermTitle', role: '弹框标题' },
        { key: 'popup.imagePermBody', role: '弹框正文（{hosts} 为图片域名）' },
        { key: 'popup.imagePermContinue', role: '按钮（允许并继续）' },
        { key: 'popup.imagePermSkip', role: '按钮（跳过图片，仅文本）' },
      ],
    },
    {
      heading: '⑥ 结果 / 错误提示 Status messages',
      items: [
        { key: 'popup.exportedMessages', role: '成功（导出 {n} 条 → {file}）' },
        { key: 'popup.copyDiagnostics', role: '抽取失败时的「复制诊断」按钮' },
        { key: 'popup.noMessages', role: '错误（未找到消息）' },
        { key: 'popup.extractFailed', role: '错误（抽取失败）' },
        { key: 'popup.exportFailed', role: '错误（导出失败）' },
        { key: 'popup.selectionModeFailed', role: '错误（无法进入选择模式）' },
        { key: 'popup.diagCopied', role: '诊断已复制' },
        { key: 'popup.diagDownloaded', role: '诊断已下载' },
        { key: 'popup.collectDiagFailed', role: '诊断收集失败' },
        { key: 'common.noActiveTab', role: '错误（无活动标签页）' },
        { key: 'common.scriptNotReady', role: '错误（页面脚本未就绪，需刷新）' },
        { key: 'common.arabicPdfUnsupported', role: '错误（阿语暂不支持 PDF）' },
        { key: 'notion.exporting', role: 'Notion 导出中' },
        { key: 'notion.exported', role: 'Notion 导出成功（后接 → URL）' },
        { key: 'notion.notConfigured', role: 'Notion 未配置提示' },
        { key: 'gdocs.uploading', role: 'Google Docs 上传中' },
        { key: 'gdocs.uploaded', role: 'Google Docs 成功（后接 → URL）' },
        { key: 'obsidian.created', role: 'Obsidian 笔记已创建' },
        { key: 'obsidian.createdFromClipboard', role: 'Obsidian 经剪贴板创建（超长对话）' },
        { key: 'obsidian.savedAsFile', role: 'Obsidian 降级下载 .md（{file}）' },
      ],
    },
  ],
})

// ============================ 预览页 Preview ============================
renderPage({
  file: 'docs/preview-reference.md',
  title: '预览页文案参考（10 语）— Preview page reference',
  source: 'src/preview/App.vue',
  intro: '> 预览页是点弹窗「预览编辑」后打开的整页：左侧编辑元数据、右侧只读预览。导出前可改标题/前言/时间戳/文件名/格式。',
  sections: [
    {
      heading: '① 标题 Header',
      items: [{ key: 'preview.title', role: '页面标题（导出预览）' }],
    },
    {
      heading: '② 元数据编辑 Metadata editor',
      items: [
        { key: 'preview.editTitle', role: '字段标签（标题）' },
        { key: 'preview.preface', role: '字段标签（前言，可选，正文前显示）' },
        { key: 'preview.timestamp', role: '字段标签（时间戳，datetime-local）' },
        { key: 'preview.filename', role: '字段标签（文件名，后接 .扩展名）' },
        { key: 'preview.format', role: '字段标签（格式）' },
        { note: '格式按钮为硬编码、不翻译：PDF / Word / PNG / Markdown / TXT / JSON（此处用「Markdown」全称，与弹窗的「MD」缩写不同）。' },
      ],
    },
    {
      heading: '③ 导出与状态 Export & states',
      items: [
        { key: 'preview.exportBtn', role: '导出按钮' },
        { key: 'common.exporting', role: '导出进行中（按钮文字临时替换）' },
        { key: 'preview.loading', role: '加载中占位' },
        { key: 'preview.notFound', role: '无可预览对话提示' },
        { key: 'preview.loadFailed', role: '预览加载失败' },
        { key: 'preview.exportedTo', role: '导出成功（→ {file}）' },
        { key: 'common.arabicPdfUnsupported', role: '错误（阿语暂不支持 PDF）' },
      ],
    },
  ],
})
