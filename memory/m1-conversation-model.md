# M1 — ConversationModel + ChatGPT Adapter + JSON 导出（V0.2，行走骨架）

## 架构主线（已落地）
`各平台 DOMAdapter → 统一 ConversationModel → 各格式 Serializer`。导出层与平台经模型解耦：新增平台只动 Adapter，新增格式只动 Serializer。

## ConversationModel（`src/shared/conversation.ts`）
- 顶层 `Conversation { schemaVersion, platform, title, url, capturedAt, model?, messages[] }`；`Message { id, role, content: ContentBlock[] }`。
- `ContentBlock` 是**判别联合**：paragraph / heading / code(language|null) / list(嵌套 ListItem) / quote(递归 blocks) / table / image / math(原始 LaTeX) / thinking(M9 填) / html(兜底)。
- **设计决策**：本文件定义【完整契约】，M1 只填子集，未识别结构降级为 `html` 块（绝不丢内容）。演进靠 `SCHEMA_VERSION`（当前 1）。
- `Platform = 'chatgpt'|'claude'|'gemini'`（不含 unknown）。`messages.ts` 里 `DetectedPlatform = Platform | 'unknown'` 给探测用——两个概念分开，避免混淆。

## DOM→blocks walker（`src/content/dom-to-blocks.ts`，三平台共享）
- 助手消息普遍是「Markdown 渲染成的 HTML」，结构跨平台相似，故抽成共享 walker，M3 接 Claude/Gemini 时大幅省事。
- `inlineToText(node)`：内联转 Markdown（`**` `_` `~~` `` ` `` `[]()` `<br>→\n`）。**KaTeX 取 `annotation[encoding="application/x-tex"]` 的原始 LaTeX**，内联包 `$...$`、块级出 `math` 块。
- `domToBlocks(root)` 遍历块级子元素；未识别容器先递归子元素、再降级段落/html。列表用 `cloneNode` 去掉嵌套子列表后取本级文本。表格单元格走 `inlineToText` 保链接/代码。
- **注**：本模块随 content_scripts 静态打包，是正常 ES 模块、可自由 import。「注入自包含约束」只针对 executeScript/toString 注入（本处不涉及）。

## ChatGPT Adapter（`src/content/adapters/chatgpt.ts`）
- 锚点：`[data-message-author-role]`（user/assistant/system/tool）+ `data-message-id`；助手内容在后代 `.markdown`，用户内容在 `.whitespace-pre-wrap` 纯文本（按空行拆段落）。
- `DOMAdapter` 接口含 `canExtract()`（页面是否有对话）+ `extract()`。`adapters/index.ts` 按平台分发，Claude/Gemini 占位。
- **上游 DOM 改版是本类最大长期风险 → M4 接自动化监控 + 失败上报。**

## 导出管线
- `shared/serializers/{index,json}.ts`：`serialize(conv, format): SerializedFile{mime,ext,content}`，可扩展注册表（M2 加 markdown/txt）。
- SW `doExport`：`serialize` → 文件名 `AIChatSnapper/<清洗标题>.json` → **data URL** → `chrome.downloads.download`。
- 消息协议扩展：`EXTRACT_CONVERSATION`（→ Content）、`EXPORT`（→ SW）。SW 的 onMessage 改 `return true` 走异步应答。

## 已知边界 / 待办
- **超长对话 JSON 走 data URL 可能撞 Chrome 下载体积上限**：SW 里**没有 `URL.createObjectURL`**（MV3 SW 限制，旧项目也因此用 data URL）。后续大文件需 offscreen document 或分块。
- ChatGPT 代码语言仅从 `code.className` 的 `language-*` 取，缺失为 null（M2 可改进，如读代码块头部语言标签）。
- 抽取正确性**尚未在真实 ChatGPT 页面验证**（开发环境无法加载实站），留待浏览器冒烟 + M4 Playwright fixtures。
