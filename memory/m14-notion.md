---
name: m14-notion
description: M14 Notion 原生块集成（首个联网） — BYOK Token、block→Notion 映射、SW 限速队列、host_permissions 绕 CORS
metadata:
  type: project
---

# M14 — Notion 原生块集成（V0.15，首个联网功能）

BYOK：用户配 Internal Integration Token（本地存、零上传我方），扩展直连 Notion API 把对话写成原生块。

## 实现
- `shared/notion/blocks.ts`（纯函数，可测）：
  - `richText(text)`：parseInline → Notion rich_text（注解 bold/italic/code + link + inline equation；**单 content ≤2000 字切片**）。
  - `blockToNotion(b)`：paragraph/heading(h1-3, 4-6→h3)/code(highlight 语言→Notion 枚举，别名归一、未知→`plain text`)/list(嵌套 children)/table(行补齐+`has_column_header`)/quote(children)/equation(原始 LaTeX)/thinking(toggle)/image(**作链接段落**)/html(剥标签)。
  - `buildNotionBlocks(conv)`：前言→quote；每条消息 heading_3(角色) + 块 + divider。
- `shared/notion/client.ts`（SW 跑）：`notionFetch`(Bearer + `Notion-Version: 2022-06-28` + ~360ms/req 限速 + 429 Retry-After 重试)、`notionTest`(/users/me)、`notionSearch`(/search 列页面)、`parsePageId`(末段 32-hex)、`exportToNotion`(createPage 带前 100 块 → 余量分批 PATCH /blocks/{id}/children)。
- `manifest` 加 `host_permissions:['https://api.notion.com/*']`；`messages` 加 NOTION_TEST/NOTION_SEARCH/EXPORT_NOTION + NOTION_OK/NOTION_PAGES/NOTION_EXPORTED；SW handle 三个。
- `Settings.notion{token,parentPageId,parentTitle}`（深合并）；Options Notion 卡片（Token 密码框 + 测试连接 + 加载页面下拉/手动粘贴 URL→parsePageId）；Popup「导出到 Notion」（`notionConfigured` 才显示）。10 语 i18n（notion.*）。
- `tests/notion.test.ts`(11)：richText 注解/equation/2000 切片、blockToNotion 各型、buildNotionBlocks、parsePageId。

## 坑（详见 CLAUDE.md §四 Notion 节）
- **SW 调 + host_permissions 绕 CORS**：Notion 不发 CORS 头；扩展上下文 fetch 被允许 host 绕过 CORS。归 SW，Popup/Options 经 sendToBackground 转发。
- **❌ parsePageId 朴素首个 32-hex 会被前缀 hex 移位**（"Pag**e**-id" 的 e）→ 取最后一段连续 hex 末 32 位。
- 硬限制：rich_text content ≤2000、单次 ≤100 顶层块、嵌套 ≤2 级、code 语言固定枚举、equation 要合法 KaTeX。
- 图片用链接段落（临时签名 URL 拉外链图 403 会让整批失败）。
- Token 当密码：本地存、password 输入、不随消息明文传（SW 从设置读）。

## 边界
- 图片非原生 image 块；深层嵌套/超 100 行表格可能撞限；真实 API 联调待用户用 Token 冒烟。

## 相关
- [[m1-conversation-model]]（block 模型）、[[m8-settings]]（设置层）、[[m12-i18n]]（notion.* 文案）、[[m6-docx]]（block→外部格式映射同源思路）。
