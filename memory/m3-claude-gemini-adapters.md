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

## 已知边界 / 待校准
- **Gemini 选择器仍未用真实 HTML 验证**（`user-query`/`model-response`/`.markdown`），待用户提供 Gemini 页面或浏览器冒烟。
- Claude 搜索/工具状态条文字会进正文（M9 reasoning 块正式处理）。
- 样例 HTML 含真实对话，禁止提交（`.gitignore` 挡 `/*.html`）。
