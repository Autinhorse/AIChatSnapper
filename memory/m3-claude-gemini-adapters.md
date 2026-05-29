# M3 — 多平台 Adapter：Claude + Gemini（V0.4）

## 解耦验证（M3 核心目的，已达成）
新增两个平台**只动了 `content/adapters/`**，`shared/serializers/*` 与 `background/index.ts` **一行未改**。证明「Adapter → ConversationModel → Serializer」解耦成立：新增平台只动 Adapter。

## 共享抽取层（`adapters/shared.ts`）
- 三平台助手消息都是「Markdown 渲染的 HTML」，抽取同构 → 抽出 `extractByTurns(platform, {selector, roleOf, contentRootOf?})`：
  - `selector` 混合选 user+assistant 节点，靠 `querySelectorAll` 文档序保证顺序。
  - `roleOf(el)` 判角色；`contentRootOf(el)` 取内容根（默认节点本身，walker 会递归穿过包装层）。
- `cleanTitle(raw, platform)` 去站点后缀，三平台共用（chatgpt 也改用它）。

## 平台选择器（best-effort，改版风险高 → M4 监控）
- **Claude**：user `[data-testid="user-message"]`，assistant `.font-claude-message`。
- **Gemini**：user `<user-query>`（内容根 `.query-text`/`.user-query-bubble-with-background`），assistant `<model-response>`（内容根 `.markdown`）。
- **ChatGPT**（M1，未变）：`[data-message-author-role]` + `.markdown`/`.whitespace-pre-wrap`，用户纯文本按空行拆段（故 chatgpt.ts 不走 extractByTurns，保留特殊处理）。

## walker 抗噪（`dom-to-blocks.ts`）
- 加 `SKIP_TAGS = {button,svg,script,style,noscript,template}` + `aria-hidden=true` + `role=button` 跳过——挡掉复制按钮、图标、无障碍镜像等污染（对三平台都有益，ChatGPT 代码块复制按钮本就在 pre 外/被 code-only 读取规避）。

## 真实 DOM 校准（2026-05-29，用户提供 Claude HTML，jsdom 验证）
- **Claude 助手容器实际是 `.font-claude-response`**，不是臆测的 `.font-claude-message`（已失效=0 命中）。臆测直接导致「只抓到用户消息、AI 回复全丢」。已修。
- 正文在内层 `.standard-markdown` 网格；用整个 `.font-claude-response` 当内容根、靠 walker 递归即可（暂含搜索/工具状态条文字如「Searched the web」，属 M9 reasoning 范畴，先留）。
- 代码块语言在 `<code class="language-powershell">`（codeLang 命中），但 `<pre>` 前另有 `<div>powershell</div>` 语言标签 → walker 加「pre 包裹元素 outside 文本≤30 当代码块」规则丢弃（见 CLAUDE.md §四）。
- 修了「空元素兜底成空 html 块」：叶子兜底改用 `textContent.trim()` 判断。
- jsdom 验证法：剥 `<style>/<link>` 避 CSS `calc()` 报错 → 挂 `document/location/Node` 到 globalThis → `adapter.extract()`。**这是 M4 fixture 测试基础**。

## Gemini 真实 HTML 验证（2026-05-29）
- 6+6 轮全部抽到，块类型丰富（heading/list/table/code/quote）。
- 修「You said」：是 `cdk-visually-hidden screen-reader-user-query-label` sr-only 标签 → walker 加 `SR_ONLY_CLASS`(sr-only/cdk-visually-hidden/visually-hidden/screen-reader) 跳过。
- 标题去后缀正则补 `Google Gemini`。
- 观察：个别 user-query 文本重复（#0=#2 等），但 DOM 里确是 6 个独立 user-query（用户重发/重生成分支），属忠实抽取、非 bug。

## ChatGPT 虚拟滚动 → 异步滚动挂载抽取（2026-05-29，关键架构）
- 实测：浏览器直存 / 旧工具导出的 HTML 都只有 **1 条 assistant + 7 条 user** 挂载。ChatGPT 卸载离屏助手消息，用户气泡常驻。页面**无内嵌对话 JSON**（mapping/author/parts 均 0，靠 API）。用户选「滚动挂载(DOM)」方案。
- `shared.ts` 改为 **`extractConversation(platform, spec)` 异步引擎**：逐屏滚 `scrollTop`、每屏 `collect()` 按 message key 去重收集、`tick(150ms)` 等挂载、到底/无进展停（上限 400 步）。
- spec = `{selector, roleOf, contentOf, scrollContainer?}`；三适配器都改用它，`DOMAdapter.extract(): Promise<Conversation>`，`content/index.ts` 改异步应答（`return true`）。
- **排序坑**：用户气泡常驻、助手随滚动才挂载 → 按采集顺序会「user 全在前」。**必须按文档 Y（`rect.top+scrollTop`）排序**。
- 去重 key：`data-message-id` || `el.id` || `角色:长度:文本前缀`(指纹)。
- `findScrollParent` 找 overflow-y auto/scroll 的可滚祖先；jsdom 无布局→null→退化 `scrollingElement`，scrollHeight=0 即「一遍采集」。
- **验证边界**：滚动挂载 jsdom 测不了，三平台静态 HTML 都退化为一遍采集（Claude/Gemini 本就全挂载 → 14/12 正确；ChatGPT 静态仍只 1 assistant）。**ChatGPT 全量须真实页面 + 加载扩展验证**。
