---
name: m8-settings
description: M8 设置页 + 文件名模板 + Popup 记忆格式 — chrome.storage.local、buildNameBase 纯函数、options_ui 自动发现
metadata:
  type: project
---

# M8 — 自定义文件名 + 设置页 + Popup 完善（V0.9）

## 实现要点
- `src/shared/settings.ts`（纯函数部分可 vitest 测，不碰 chrome）：
  - `Settings { lastFormat, filenameTemplate, subdir }` + `DEFAULT_SETTINGS`（`{lastFormat:'pdf', filenameTemplate:'{title}', subdir:'AIChatSnapper'}`）。
  - `loadSettings/saveSettings`：`chrome.storage.local`（key `settings`），try-catch 收敛 lastError（Promise 版以 reject 抛出）。
  - `buildBase(conv, template)`：替换 `{title}{date}{time}{platform}`，时间取 `conv.capturedAt`（抽取时固定，**不 new Date() 漂移**）+ `sanitizeFilename`（去 `\/:*?"<>|`、限 120）。
  - `buildNameBase(conv, settings) → {subdir, base}`：一次生成、多文件共用同一 base（CLAUDE.md §四「多文件共用文件名主干」约定，当前单文件先立约）。
- `src/options/{index.html,main.ts,App.vue}`：`options_ui` open_in_tab。模板输入 + 变量插入按钮（光标处插入）+ 实时预览 + 默认格式 + 子目录；防抖 300ms 自动保存「已保存✓」。复用 `../popup/style.css`（Tailwind）。
- `background`：`EXPORT` 里 `buildNameBase(conv, await loadSettings())` → 三类导出（text/pdf/docx）用 `${subdir}/${base}.${ext}`（删掉旧 `sanitizeBase`）。
- Popup：`setFormat` 选格式即存 `lastFormat`；onMounted `loadSettings` 恢复格式；「设置」按钮 `chrome.runtime.openOptionsPage()`。
- `selection.ts`：`setDefaultFormat`（initSelectionUI 里 loadSettings 跟随），浮动面板选格式也 `saveSettings`，三处格式记忆同步。

## 坑 / 注意
- **options_ui 页 @crxjs 自动发现**（同 popup），**无需** vite `rollupOptions.input`；只有 manifest 外的独立页（offscreen）才要显式登记。见 CLAUDE.md §四。
- 文件名时间用 `conv.capturedAt` 而非 `new Date()`，避免同一导出多次取时间漂移。
- 子目录单层、sanitize 去斜杠防路径穿越。

## 验证 / 边界
- `tests/settings.test.ts`(10)：模板替换、sanitize、回退、限长、buildNameBase。`npm test` 89 项 + build 通过（dist 出 `src/options/index.html`）。
- 边界：模板变量固定 4 个；PDF 高级自定义（字体/边距/页大小/TOC）留 M10；Options 交互待真实冒烟。
- 相关：[[m1-conversation-model]]（capturedAt）、[[m5-vector-pdf]]/[[m6-docx]]（导出文件名消费点）、[[m7-selective-export]]（格式记忆同步）。
