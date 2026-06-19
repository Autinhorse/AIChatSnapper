---
name: on-demand-permissions
description: 1.0.9 按需平台权限重构（核心3静态+长尾7 optional）降安装弹窗 + Google Docs 授权后自动开文档修「没反应」
metadata:
  type: project
---

# 按需平台权限 + Google Docs 授权 UX（1.0.9，2026-06-19）

**背景/动机**：安装弹窗会把所有静态声明的平台域列成「读取并更改你在 X 的数据」。10 个平台（含豆包/Kimi 等海外用户不识的中文站）一次性列出会劝退——而主力客户在海外。

## 改了什么
- **分档（单一真相源 `src/shared/platform-hosts.ts`）**：
  - 核心 3（ChatGPT/Claude/Gemini）→ 静态 `content_scripts.matches` + `host_permissions`（开箱即用）。
  - 长尾 7（DeepSeek/Grok/Perplexity/豆包/Kimi/Mistral/通义）→ `optional_host_permissions`，首次用到才 `chrome.permissions.request`。
- **无需 `registerContentScripts`**：`ensureContentScript` 早已用 `executeScript({files: manifest.content_scripts[0].js})` 按需注入，对任何 URL 有效（点开扩展即有 `activeTab`）。本品抓取/选择导出都 popup 触发、每次注入 → 不需要持久注册。**抽取/文本/PDF 导出对长尾平台零额外授权**；optional 平台 host 仅用于图片嵌入时 SW 取同源图。
- **❌→✅ 关键修正（1.0.10）：绝不在导出流程中途申请权限**。1.0.9 曾在 `exportAll`/`extractActive`/`startSelection` 里 `await primeImageAccess`/`ensurePlatformHostAccess` —— `chrome.permissions.request` 会弹框关掉 popup → 正在进行的导出丢失（用户实测「图床授权完没反应、要再点」，同 GDocs OAuth）。**正解**：导出流程不申请任何权限（activeTab 抓取、图片 best-effort）；图片资源权限由**独立横幅**申请：`needsMediaGrant`（`hasMediaAccess` 为 false）→「启用图片」横幅（含「暂不」）→ `openMediaPrime` 预说明框 →`ensureMediaAccess`（申请该平台 图床+长尾页面host 并集）。授权弹框关 popup 也不丢导出，重开即生效。`permissions.ts`：`ensureMediaAccess`/`hasMediaAccess`/`mediaHostLabels`。i18n `common.platformGrant{Notice,Btn,Skip}` 改为图片措辞（10 语）。
- **例外**：`preview/App.vue` 是整页 tab、非 popup，permission 弹框不关它 → 其 `ensureImageHostAccess` 仍可中途申请（保留）。
- **Google Docs「授权完没反应」修复**：首次 interactive OAuth 弹窗会关掉 popup → 等结果的 await 断、结果丢。对策：SW `EXPORT_GDOCS` 成功后 `chrome.tabs.create({url})` 主动打开生成的文档（popup 已关也有反馈）。详见 `docs/pitfalls/07`。这条与上面是同一类「交互式授权关 popup」根因。

## 边界 / 待真机验证
- 权限申请、长尾平台首次授权引导、GDocs 授权后自动开文档——均需真机冒烟（headless 测不了 chrome.permissions/identity）。
- 老用户迁移：从必需降 optional 是减权限、Chrome 静默；长尾平台对老用户变「首次授权一次」。上架仅一天无存量用户，按用户决定不做迁移提示。
- 商店材料权限说明需同步（host 必需变少、optional 增多）——合并后再更新 listing。

## 相关
- 坑：`docs/pitfalls/00-架构通用.md`（按需权限）、`docs/pitfalls/07-联网集成.md`（GDocs 授权 popup 死）。
- [[m15-gdocs]]（GDocs 流程）、[[m7-selective-export]]（ensureContentScript 注入）、[[release-1.0-prep]]（key 钉扩展 ID）。
