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
- **无需 `registerContentScripts`**：`ensureContentScript` 早已用 `executeScript({files: manifest.content_scripts[0].js})` 按需注入，对任何 URL 有效（只要有该 tab 的 host 权限或 activeTab）。本品抓取/选择导出都 popup 触发、每次注入 → 不需要持久注册。
- **引导**（用户要求重点）：popup `needsPlatformGrant`（长尾且未授权）→ 顶部琥珀色「在 {平台} 上启用」引导条；点启用或直接点导出都在用户手势内 `ensurePlatformHostAccess` 申请，拒绝报 `common.platformNotGranted`。`permissions.ts` 加 `ensurePlatformHostAccess`/`hasPlatformHostAccess`。i18n 加 `common.platformGrant{Notice,Btn}`/`platformNotGranted`（10 语 vue-i18n）。
- **Google Docs「授权完没反应」修复**：首次 interactive OAuth 弹窗会关掉 popup → 等结果的 await 断、结果丢。对策：SW `EXPORT_GDOCS` 成功后 `chrome.tabs.create({url})` 主动打开生成的文档（popup 已关也有反馈）。详见 `docs/pitfalls/07`。

## 边界 / 待真机验证
- 权限申请、长尾平台首次授权引导、GDocs 授权后自动开文档——均需真机冒烟（headless 测不了 chrome.permissions/identity）。
- 老用户迁移：从必需降 optional 是减权限、Chrome 静默；长尾平台对老用户变「首次授权一次」。上架仅一天无存量用户，按用户决定不做迁移提示。
- 商店材料权限说明需同步（host 必需变少、optional 增多）——合并后再更新 listing。

## 相关
- 坑：`docs/pitfalls/00-架构通用.md`（按需权限）、`docs/pitfalls/07-联网集成.md`（GDocs 授权 popup 死）。
- [[m15-gdocs]]（GDocs 流程）、[[m7-selective-export]]（ensureContentScript 注入）、[[release-1.0-prep]]（key 钉扩展 ID）。
