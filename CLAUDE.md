# AI Chat Snapper - 专属 AI 编码行为准则 (CLAUDE.md)

你现在是 AI Chat Snapper 浏览器插件项目的资深首席架构师。在编写、重构或调试代码时，必须无条件遵循本文件列出的所有技术栈规范、工程架构和插件开发特有的避坑指南。

> 产品名 **AI Chat Snapper**（官网 browserextensions.co，软件页 browserextensions.co/aichatsnapper）。
> 内部标识（npm 包名 `AIChat-snapper`、隔离世界全局 `__AIChatsnapper__`、元素 ID `__pc_*`、项目目录）
> 保留旧名以免无谓改动，**不影响用户**。

---

## 一、 项目定位与设计哲学

* **定位**：一个覆盖 ChatGPT/Claude/Gemini 三大平台、所有功能完全免费、严格离线优先的隐私友好型 AI 对话导出扩展，以「矢量 PDF 本地生成 + 多平台统一适配 + 格式高保真」为核心差异化
* **设计哲学**：
  * **极速无感**：尽量使用异步非阻塞操作，避免阻塞网页主线程。
  * **隐私至上**：所有核心的打包、截图、脱敏（马赛克）均在本地沙盒完成，除非用户使用 AI 功能和主动选择上传，否则不上传任何网页内容。
  * **代码克制**：AI 生成的代码必须逻辑严密、无废话、不提供废弃的 API。

---

## 二、 技术栈与语言规范 (Tech Stack)

所有新模块和代码生成必须严格限定在以下技术栈内：

* **核心标准**：**Chrome Extension Manifest V3 (MV3)**。严禁引入任何 MV2 的废弃语法（如 `chrome.extension` 或持久化 Background Pages）。
* **开发语言**：**TypeScript (TS)**。必须编写完善的 Interface 和 Type 定义，严禁泛滥使用 `any`。
* **构建工具**：**Vite** 配合 `@crxjs/vite-plugin`。
* **界面框架**：**Vue 3 (SFC)** 或 **React**（根据您本地初始化选的，可删减留一）+ **Tailwind CSS**。
* **网络与存储**：使用原生 `fetch` 与 `chrome.storage.local`（或 `chrome.storage.session`）。

---

## 三、 浏览器插件核心架构分工

在修改或增加功能时，必须认清以下三层的边界，严禁跨界乱调 API：

1. **Content Script (注入脚本)**：
   * *职责*：直接在用户网页上下文中运行。负责 DOM 手术刀剪裁、高亮划线、马赛克模糊、图片/多媒体资产的就地嗅探。
   * *限制*：无法直接调用底层下载 API、无法跨域 fetch。需要调用高级权限时，必须通过 `chrome.runtime.sendMessage` 发送给 Service Worker。
2. **Background / Service Worker (后台脚本)**：
   * *职责*：长寿命的后台事件监听器。负责处理大文件打包、PDF 超链接注入渲染、连续翻页爬虫控制、与外部 AI 接口通信。
   * *限制*：**MV3 下它是非持久化的（随时会被系统杀死）**。状态必须持久化到 `chrome.storage` 中。不能直接访问网页 DOM，不能使用 `window` 或 `document` 对象。
3. **Popup / SidePanel (插件界面)**：
   * *职责*：提供现代化的用户交互面板（如嗅探结果列表、保存设置、历史记录管理）。
   * *限制*：只有在面板打开时才运行，关闭即销毁。

---

## 四、 核心特色功能开发特别注意事项 (核心避坑指南)

## 杀手功能

| 优先级 | 功能 | 针对痛点 | 备注 |
|---|---|---|---|
| P0 | 矢量 PDF 本地导出（零数据上传） | ChatGPT Exporter 等竞品 PDF 上传服务器+付费墙的隐私和体验痛点 | 采用 pdfmake 纯矢量方案，文字可选中可搜索；全部资源打包进扩展实现 100% 离线生成。需在 v1 发布前完成 500+ 轮长对话的性能压测。作为核心差异化卖点重点宣传。 |
| P1 | 跨平台对话合并导出 | 用户同时使用多个 AI 平台，需要合并对比/综述，目前无竞品真正实现 | 基于已有 Adapter + ConversationModel 增量实现：在各平台页面提供「加入合并队列」按钮，状态存 chrome.storage.local；Popup 中调整顺序、设置分隔样式后统一导出。建议 v1.5 上线，需投入专门 UX 资源打磨跨页面操作的引导流程。 |
| P2 | 导出内容智能摘要与结构化提炼 | 所有竞品只做原样导出，无智能加工；从「存档工具」升级为「知识提炼工具」 | 按人工决策，v1 不上，留作 v2 的核心杀手功能。届时采用「BYOK 为主 + Chrome 内置 AI 降级」策略。本期不投入开发资源。 |

## 特色功能

| 优先级 | 功能 | 针对痛点 | 备注 |
|---|---|---|---|
| P0 | 高保真 Word (.docx) 导出 | 职场用户提交报告/二次编辑需求，且作为 Google Docs 间接集成的基础 | 使用 docx.js，代码块通过解析 token 生成带颜色的 Run 序列模拟语法高亮，公式用 KaTeX→SVG→PNG 嵌入。一举支撑 Word 与 Google Docs 两个场景。 |
| P0 | 三大平台统一适配（ChatGPT / Claude / Gemini） | 竞品多数只支持 ChatGPT，用户被迫安装多个扩展 | 各平台独立 DOMAdapter + 统一 ConversationModel，导出层与平台解耦。是整个产品的技术地基，也为合并导出铺路。 |
| P1 | 选择性导出（Checkbox 多选 + Shift 范围选择） | 长对话场景下用户只想导出部分内容；体现「导出范围精细化」定位 | Content Script 注入 Shadow DOM 隔离的 Checkbox，支持 Shift+点击范围选择；MutationObserver 处理动态加载消息的重新注入。 |
| P1 | 导出 Deep Research / Reasoning Steps 内容 | 推理模型普及后用户对完整思考过程的存档需求 | 在各平台 Adapter 中识别折叠的推理块/Research 块并提取，作为可选导出段落。 |
| P1 | 自定义文件名（含时间戳、对话标题模板变量） | 竞品支持但实现深度不一，提升用户掌控感 | 支持 {title} {date} {platform} 等模板变量，默认从对话标题自动填充。 |
| P1 | PDF 高度自定义（字体、边距、页面大小、深浅色、目录、时间戳） | ChatGPT Exporter 在此方向做得最深，专业用户（律师、研究员、教师）强需求 | 基于 pdfmake docDefinition 配置层，提供常用预设 + 高级自定义面板。 |
| P1 | 界面多语言 + 阿拉伯语 RTL 完整支持 | 竞品集体忽视 RTL 市场，覆盖中东/北非的差异化机会 | CSS logical properties + 动态 html[dir]；PDF 嵌入 Amiri/Noto Naskh Arabic 字体并设置 RTL 方向；Word 段落 bidi 属性。按拍板决策，字体直接打包进扩展。 |
| P1 | 轻量导出预览 + 关键字段编辑 | 用户对导出质量的掌控感、降低「导完发现错」的挫败感 | v1 先做只读预览 + 文件名/标题/前言/时间戳等元数据编辑；v2 再升级为 CodeMirror 全文编辑面板。 |
| P1 | 导出为图片/长图分享卡片 | 社交分享场景，AI Exporter 已支持 | 基于 html2canvas 渲染为长图，提供基础样式模板。 |
| P1 | Notion 原生块集成（用户自带 Integration Token） | 竞品 Notion 集成多为纯文本粘贴，原生块映射是真正差异化 | 采纳分级处理推荐：v1 投入做高质量原生块映射（paragraph/code/heading/table/equation），用户配置 Internal Integration Token，扩展端直接调用 Notion API；必须配套高质量图文配置向导以降低门槛。请求队列处理速率限制。 |
| P1 | Google Docs 间接集成（.docx 下载 + 上传引导） | Google Workspace 用户协作需求，但 OAuth 配置门槛过高 | 采纳分级处理推荐：v1 复用高保真 .docx 导出，导出后 UI 引导用户上传 Drive 自动转 Google Docs；功能描述上诚实表述，避免承诺一键集成。 |
| P2 | 导出为 CSV/Excel | 数据分析用户场景 | 将消息列表按角色/时间/内容列结构化输出，可放到 v1.x 迭代。 |

## 基础功能

| 优先级 | 功能 | 针对痛点 | 备注 |
|---|---|---|---|
| P0 | 导出为 Markdown 格式 | 用户分享/二次编辑的基础需求，竞品全员支持，缺失即差评 | 基于统一 ConversationModel 直接序列化为 Markdown，保留原始 LaTeX 字符串以便在 Obsidian/Typora 二次渲染。 |
| P0 | 导出为纯文本 TXT 格式 | 最基础文本存档需求 | 从 ConversationModel 去除格式标记输出。 |
| P0 | 导出为 JSON 格式 | 面向开发者用户的结构化数据需求 | 直接序列化 ConversationModel，作为我们对外的统一数据格式。 |
| P0 | 格式保真度核心引擎（代码块、表格、列表、公式、CJK 字体） | 竞品普遍格式丢失/错乱的痛点，是本品类存在的核心理由 | 贯穿所有导出格式的底层能力。代码块用 highlight.js 着色；公式用 KaTeX 渲染并按格式特化输出（MD 保留原文、PDF 嵌入 SVG、Word 嵌入 PNG、Notion 用 equation 块）；嵌入 CJK 字体保证中文 PDF 渲染。 |
| P0 | Adapter 自动化监控与解析失败上报机制 | 上游平台频繁改版导致 Adapter 失效、用户遭遇静默错误 | 采纳推荐：搭建 Playwright E2E 测试每日 CI 跑各平台导出并告警；解析失败时在 UI 明确报错并提供「帮助我们改进」按钮，用户知情同意后上报匿名化 DOM 片段。是长期可维护性的关键基础设施。 |
| P0 | 一键全部导出 | 竞品的基础操作预期 | Popup 顶部主按钮，默认导出全部对话为用户上次选择的格式。 |
| P0 | 严格离线优先 + 隐私零上传承诺 | 竞品 PDF 走服务器、数据上传隐私焦虑 | 按拍板决策：PDF 库 / KaTeX / 阿拉伯语字体 / CJK 字体等约 3-5MB 资源全部打包进扩展，核心导出 100% 离线；仅 Notion API 等本就联网的功能联网。隐私承诺写入产品官网与商店描述，作为核心品牌资产。 |


## 从旧项目迁移的可复用避坑（本项目同样适用）

> 以下条目从前一个浏览器插件项目（`dev-ref.md`）提炼，**已验证、与本项目功能直接相关**。完整原始记录见 `dev-ref.md`，本节只保留本项目会踩到的部分并按本项目场景重述。后续本项目自己踩的坑按 §五 规则追加到此节。

* **页内 UI 必须挂 Shadow DOM（选择性导出 Checkbox / 预览 / 任何注入面板）**：宿主网站（含 ChatGPT/Claude/Gemini 自身）的全局 CSS 会污染插件 UI；UI 一律挂在 Shadow DOM 内隔离。注入工具条须 `mousedown` 时 `e.preventDefault()`，否则点击会清空页面文字选区。

* **动态加载消息要靠 MutationObserver 重注入**：三大平台都是虚拟滚动 / 流式增量渲染，消息节点动态进出 DOM。选择性导出的 Checkbox、推理块识别等注入逻辑必须用 MutationObserver 监听并对新增消息重新注入，不能页顶一次性扫描。

* **注入函数自包含约束**：凡经 `chrome.scripting.executeScript` 或 `Function.prototype.toString()` 注入页面的函数（Adapter 抽取器、Checkbox 注入器等），**所有辅助函数必须定义在函数体内**，严禁引用模块外变量 / import，否则注入后报 `ReferenceError`。

* **跨域图片取字节必须绕缓存 CORS fetch**：导出图片 / Word 嵌 PNG / Notion 上传图时，对跨域 `<img>` 直接设 `crossOrigin='anonymous'` 再 canvas 读会命中无 CORS 头的缓存 → `SecurityError`。必须 `fetch(url, {mode:'cors', cache:'no-store'}) → .blob() → URL.createObjectURL`。且 **fetch 须在页面上下文跑**（SW 仅 activeTab，无任意跨域权限）；无 CORS 取不到则退回原 URL。

* **剪贴板写入的手势窗口**：「复制为 Markdown」等用 `navigator.clipboard.writeText` 需 transient activation；若在异步抽取 / 渲染之后写入，手势可能已过期 → `NotAllowedError`。对策：先试 async API，失败降级 `execCommand('copy')`，再失败由 SW 降级下载文件。

* **同一次导出多文件须共用文件名主干**：一次导出可能产出多文件（如 file 模式 MD + 各独立图片、PDF + 附件）。`new Date()` 每次调用时间戳会漂移导致不同名。抽 `buildNameBase()` 一次生成 `{subdir, base}`，所有产物共用同一 `base`，相对引用才对得上。

* **SW 非持久化 + 大任务分块状态**：长对话渲染 PDF / 打包大文件时 SW 随时被杀；超长任务的进度 / 分块状态须落 `chrome.storage`。**html2canvas / DOM 渲染不能在 SW 跑**（无 `window`/`document`）——图片导出、KaTeX 渲染等须在页面或 Popup 上下文完成。`OffscreenCanvas` 的 2D `fillText/drawImage` 在 SW 可用（系统字体可用），用于品牌页脚等纯绘制。

* **独立全屏页须在 vite 显式登记入口；manifest 内页面则自动发现**：`@crxjs` 自动发现 manifest 里引用的页面（`action.default_popup`、`options_ui.page`）——M8 的 Options 页只在 `manifest.ts` 加 `options_ui` 即被打进 dist，**无需** vite input。但**不在 manifest 里的独立全屏页**（「导出预览」/「历史」/offscreen 等）@crxjs 发现不了 → 必须在 `vite.config.ts` 的 `build.rollupOptions.input` 显式加（offscreen 即如此），否则 dist 无此页。判据：页面在 manifest 里被引用 = 自动；纯自挂载 = 手动登记。

* **改注入脚本后必须 F5 刷页面再测**：注入的脚本与幂等锁（`window.__AIChatsnapper__` 等）随页面 JS 上下文存活，扩展重载**不清**。残留旧版 + 幂等锁挡住重注入 → 行为仍用旧代码。调试 Adapter / 注入器时改完代码必须刷新页面（正常用户首次使用即新代码，不受影响）。

* **❌ 平台识别别绑 content script PING（扩展更新后会误判「未识别」）**：Popup 原先靠给 content script 发 `PING` 拿平台。但扩展更新后旧页面里的 content script **context 已失效（消息不通）** → PING 失败 → 回退「未识别 + 需刷新页面」，即便用户就在 chatgpt.com。**正解**：平台判定**纯读 `tab.url` 走 `detectPlatform()`**（Popup 有 `activeTab` 即可读 url，根本不需要 content script）；content script **只有「抽取对话」才需要**。**抽取前按需注入免刷新**：先 PING，不通则 `chrome.scripting.executeScript({target:{tabId}, files: chrome.runtime.getManifest().content_scripts[0].js})` 重新注入（@crxjs 哈希文件名从 dist manifest 动态取，别硬编码）——`activeTab`+`scripting` 权限足够，注入失败（chrome:// 等受限页）不抛、返回未就绪让上层提示刷新。**❌❌ 注入后别立即发消息——@crxjs loader 是异步的**：loader 内是 `(async()=>{ await import(getURL(realModule)) })()`，`executeScript` 一返回时真正模块还没 import 完、`onMessage` 监听器**尚未注册** → 立刻 EXTRACT 必撞 `Could not establish connection. Receiving end does not exist.`（用户实测：平台已识别但导出报此错）。**必须注入后轮询 PING 直到 PONG（≤2.5s，25×100ms）再抽取**。**教训**：①「能力可用性」分层——能从 URL/tab 元数据直接得到的（平台、标题）别绕 content script，只有真正要读页面 DOM 的才依赖注入；②`executeScript` resolve ≠ 注入脚本就绪，凡注入的是异步 loader（@crxjs/动态 import）都要轮询握手而非假定同步可用。

* **TS 响应类型用精确字段收窄**：`ResponseMessage` 联合类型判别要用不会误命中的精确字段（如 `'downloadId' in response`），别用多个变体都可能有的字段。


## 本项目实战避坑（对话抽取 / DOM walker）

* **❌ 代码块的「语言标签 div」会被抽成游离段落**：ChatGPT/Claude 把 `<pre>` 包在带语言标签（如 `<div>powershell</div>`）+ 复制按钮的容器里。若 walker 按容器逐子元素递归，语言标签会变成一个孤立段落「powershell」混进正文。正解（`dom-to-blocks.ts`）：**遇到「内含 `<pre>` 且 pre 之外文本很短(≤30 字)」的元素，整体当一个代码块**并 return，丢掉标签/按钮；高层容器因含正文 outside 文本长，不会误命中。语言仍从 `<code class="language-*">` 取。

* **❌ 空元素别兜底成 html 块**：walker 叶子兜底若用 `el.outerHTML.trim()` 判断，像 `<div class="overflow-hidden"></div>` 这种空容器会产出一个空 `html` 块。**改用 `el.textContent.trim()` 判断**——无文本即丢弃，纯媒体（img 等）已由上游 case 处理。

* **❌❌ 块公式判定「碰巧含有」就塌缩 → 吞掉整段正文（重大坑）**：walker 原先用 `el.querySelector(':scope > .katex-display')` 判断块公式——本意是把 `<p><span class=katex-display>…</span></p>` 这类纯包裹层识别成块公式。但 **Claude 的 `.standard-markdown` 正文容器把多个 `<span class="katex-display">` 与段落并列作直接子节点**（实测最后一条助手消息：3 段文字 + 4 个 katex-display + 2 段文字共 9 个直接子节点）。该容器 `:scope > .katex-display` 为真 → 整段正文被当成「一个公式块」，`mathLatexOf` 取子树第一个 annotation（`E=mc²`）后 `return`，**其余 5 段文字 + 3 个公式全部被丢弃**。现象：导出的 PDF/JSON「后面一段信息不全」，最后一条助手消息只剩第一个公式。**修复**（`dom-to-blocks.ts` `displayMathTarget`）：只在「元素本身是 `.katex-display`/`.math-block`」或「恰含**单个**块公式且公式之外文本极短(≤10)」时才塌缩；否则落到 default 递归，让每个 `katex-display` 子节点各自成块、段落各自保留。**教训**：凡「命中即 return 吞掉整个子树」的判定，必须像代码块启发式那样加「公式/代码之外文本很短」的护栏，绝不能因容器「碰巧含有」某结构就塌缩。**真实页面 HTML 跑 jsdom 复现验证**（多公式并列结构已固化进 `tests/fixtures.ts` 的 `CLAUDE_HTML` 作回归）。

* **❌ Claude「思考过程」剔除别靠折叠类名，要按 `.standard-markdown` 划界**：思考态是生成时的中间过程、最终结果页折叠不显示，应从导出中去掉。曾试「删除 class 含 `grid-rows-[0fr]` 的折叠思考块」——**只对折叠态有效**：实测某次捕获里思考块是**展开态**（`grid grid-rows-[auto_auto]` 的 `row-start-1`，`grid-rows-[0fr]` 出现 0 次）→ 思考摘要（如「识别教育请求并决定…」「评估了LaTeX渲染能力…」）原样泄漏进 msg-1/msg-5 正文。正解（`claude.ts` `contentOf`）：**助手只从 `.standard-markdown` 容器抽取**——实测每条回复真正正文恰在 1 个 `.standard-markdown` 内，思考块/工具块都在其外，按此划界天然排除、不依赖任何折叠类名。一条回复可能有多个 `.standard-markdown`（被工具块分段）→ 全取拼接（过滤嵌套）；找不到则退回整体抽取绝不丢内容。**教训**：折叠/展开是同一块的两种视觉态、类名不同，按「内容容器」划界比按「折叠类名」黑名单稳。
  * **M9 续：思考块「默认排除、可选抽回」是一体两面**：上面按 `.standard-markdown` 划界让答案默认干净排除思考；M9 的「导出思考过程」开关（`includeThinking`，默认关）则反向——`content/thinking.ts` `extractThinking` 用候选选择器 + 文案 toggle 兜底在 `.standard-markdown`**之外**把思考块单独抽回，置于答案前。关键是 `excludeSelector`（Claude `.standard-markdown`、ChatGPT/Gemini `.markdown`）确保抽思考时不把答案容器误纳入。思考块选择器 best-effort、只在推理模型出现，无真实 fixture → 合成 DOM 测通路 + 真实页面校准（同 M3 选择器策略）。

* **平台选择器随时会失效，必须验证而非假设**：Claude 助手容器类名从 `.font-claude-message`（我臆测）→ 实际是 `.font-claude-response`，臆测直接导致「只抓到用户消息、AI 回复全丢」。**新增/改平台适配器必须用真实页面 HTML 跑 jsdom 验证**（见下条），不能凭记忆写选择器。

* **DeepSeek（chat.deepseek.com）适配要点**：消息 `.ds-message`；助手正文 `.ds-assistant-message-main-content`（=.ds-markdown，KaTeX 带 `annotation` 原文 LaTeX，walker 直接吃）；用户文本在 `.fbb737a4`（哈希类、脆弱）。**角色判定靠「消息内是否含 `.ds-assistant-message-main-content`」而非哈希类**（DeepSeek 类名全哈希、改版即变，用户/助手的区分类 `d29f3d7d` 同样脆，故按内容容器判，同 Claude 的 `.standard-markdown` 思路）。用户为纯文本（DeepSeek 不渲染用户 Markdown）→ 按空行分段（同 ChatGPT）。**❌ 已知边界：DeepSeek 代码块语言取不到**——它把语言放在 `.md-code-block-banner`（banner）而非 `<code class="language-*">`，walker 的 `codeLang` 读不到 → 代码块无语言标签（内容完整、仅缺高亮语言）。banner 文本短（≤30）会被代码启发式当「pre 之外短文本」丢弃，不会变游离段落。要补语言需让 walker 特判 banner（耦合平台类名，暂不做）。

* **jsdom 跑真实页面 HTML 验证适配器**：适配器逻辑可脱离浏览器测——`new JSDOM(html)` 后把 `document/location/Node` 挂到 `globalThis`，直接 `await adapter.extract()`。**坑**：jsdom 急切解析 CSS、对页面里的 `calc()` 等报错 → 先正则剥掉 `<style>`/`<link>` 再喂给 jsdom（抽取不需要 CSS）。这套是 M4 fixture 测试的基础。**样例 HTML 含真实对话内容，禁止提交**（`.gitignore` 已挡 `/*.html`）。

* **❌ ChatGPT 虚拟滚动：一次性 querySelectorAll 只拿到可见窗口**：ChatGPT 卸载滚出视口的助手消息（实测整段对话的 DOM 里只剩 **1 条 assistant**，但 7 条 user 气泡全留——用户气泡轻、留着，助手长消息重、卸载）。**且页面 HTML 里没有内嵌完整对话 JSON**（无 `mapping`/`author`/`parts`，靠 API 加载）。故抽取必须【异步逐屏滚动挂载 + 边滚边采集去重】（`shared.ts` `extractConversation`），复用旧项目「逐屏同步采集」思想。**坑中坑**：用户气泡常驻挂载、助手随滚动才挂载 → 按「首次采集顺序」组装会变成「所有 user 在前、assistant 在后」，**必须按文档 Y 坐标（`rect.top + scrollTop`）排序**还原对话顺序。去重 key 优先 `data-message-id`，缺失退化为「角色+长度+文本前缀」内容指纹。**此滚动逻辑 jsdom/静态 HTML 测不了（无布局、scrollHeight=0，退化为一遍采集），只能真实页面验证。**


## 本项目实战避坑（矢量 PDF / pdfmake / offscreen）

* **PDF 渲染必须在 Offscreen Document，不能在 SW**：SW 无 DOM、且**无 `URL.createObjectURL`**（大 PDF 走 data URL 会撞下载体积上限）；公式渲染、Blob 下载都需要 offscreen。流程：Popup→SW(`ensureOffscreen`+`doExportPdf`)→offscreen(`RENDER_PDF`)→`getBlob`→blob URL→SW `chrome.downloads`。权限 `offscreen`。offscreen html 须在 `vite.config` 的 `rollupOptions.input` 显式登记（@crxjs 不自动发现）。

* **pdfmake 锁 0.2.23 + 深路径要 alias**：0.3.x 无预构建浏览器包（要 bundle 源码 + node polyfill，痛）；0.2.x 有自包含 UMD `build/pdfmake.js`。但其 `browser` 字段是字符串，vite 解析 `pdfmake/build/pdfmake.js` 深路径会失败 → `resolve.alias` 锚到绝对路径绕过。

* **❌ pdfmake getBlob 是回调式**：运行时 UMD 的 `getBlob(cb)` 与 `@types` 的 `Promise` 签名不符；用 Promise 形式报 `getBlob is an async method and needs a callback argument`。以运行时为准（回调 + 类型 cast）。

* **❌❌ pdfkit ToUnicode 计数 bug → CJK PDF 复制/搜索全乱码（重大坑）**：`@foliojs-fork/pdfkit` 的 `toUnicodeCmap` 把字形按 256 分块成多段 `bfrange`，却**硬编码声明 `1 beginbfrange`**。宽容解析器（poppler）读全部，**严格查看器（Chrome/Adobe）拒绝整张 CMap → 全文（含英文）复制乱码、搜索失效**。现象：≤256 字形 PDF 正常、更大的全乱码；中文显示正常但复制乱码。**修复**：`1` → `${ranges.length}`，patch-package 打补丁到 `pdfmake/build/pdfmake.js`（offscreen 用的包）+ 源码 `@foliojs-fork/pdfkit`，`postinstall: patch-package` 在 CI 重打。**教训**：「显示正常」≠「文本层正常」；CJK PDF 必须验证复制/搜索，且 **poppler/pdftotext 太宽容、不能作为 Chrome/Adobe 兼容性的判据**（poppler 会用字体 cmap 兜底，掩盖坏 CMap）。

* **按需 CJK 字体（方案 A）**：检测对话含 CJK 才下载 Noto Sans SC（offscreen `fetch`，jsDelivr/expo-google-fonts 真 TTF，带 CORS）→ CacheStorage 缓存 → 之后离线。纯拉丁对话永不下载。Noto Sans SC 含 Latin+CJK → 含 CJK 时整篇用它一套字体（pdfmake 不支持字体内回退）。MV3 CSP 禁远程 script，但 `fetch` 字体数据可以。

* **MathJax 打包需 define `PACKAGE_VERSION`**：`mathjax-full/js/` 引用构建期常量 `PACKAGE_VERSION`，缺失会 require 不存在的文件 → vite `define: { PACKAGE_VERSION: '"3.x"' }`。用 `liteAdaptor`（无 DOM）`texToSvg`。SVG 用 `ex` 单位 + viewBox → 剥 `ex` 的 width/height/style、按 viewBox 宽算 pt 传给 pdfmake。**inline `$..$` 公式 pdfmake 无法行内嵌 SVG → 仍是文本**。

* **❌❌ 行内公式转 Unicode 上下标 → CJK 字体缺字形显示成方框（重大坑）**：行内 `$..$` 公式 pdfmake 无法嵌 SVG → 走 `latexToUnicode` 转 Unicode 近似（`10^8`→`10⁸`、`m_1`→`m₁`）。但 **pdfmake 不做字体内回退**，整篇用 NotoSansSC 时，该字体**几乎不含「上标/下标」Unicode 区块**（U+2070–209F）：实测**上标仅 `¹²³⁴` 有字形，`⁰⁵⁶⁷⁸⁹⁺⁻ⁿⁱ` 全缺；下标块完全没有**（用户实测 CJK PDF 里 `10⁸`/`10⁻¹¹`/`m₁m₂` 全是方框）。连 Roboto 也缺字母下标 `ₐₑₒₓₜₙ`。**修复**（`latex-unicode.ts`）：按字体真实字形覆盖（fonttools 实测，记在 `FONT_SUP_SAFE`/`FONT_SUB_SAFE`）过滤 SUP/SUB 映射表——字体有的码位保留漂亮 Unicode，缺的落到既有 ASCII 降级路径（`^x`/`_x`/`^(body)`，永远可读）。`buildDocDefinition` 用模块级 `currentFont`（同 `currentMath` 套路）把当前字体名传给两处 `latexToUnicode`；TXT 不传 `font` → 保留全 Unicode（系统字体覆盖足够）。**块级公式走 MathJax→SVG 是矢量、不吃字体字形，不受影响**（除非 MathJax 加载失败回退文本，那条路径也已 font-aware）。**教训**：和重音坑（0.6.4/0.6.5「math accents → bare letter」）同源——CJK 字体的扩展拉丁/上下标/组合符覆盖都很差，凡要在 PDF 文本层输出非 ASCII 数学字符，必须先验证目标字体有该字形，否则降级。**新增打包字体时须用 fonttools 复测覆盖并更新安全集**。
  * **❌ 续坑：对话原文里【字面书写的 Unicode 上下标】也会方框（latexToUnicode 管不到）**：上面只修了 `$..$` LaTeX 路径，但 ChatGPT/Claude 常在 prose 里**直接写 Unicode 下标**（实测 `m₁, m₂：物体质量`，原文 HTML 就是字面 U+2081/2082，非 KaTeX）→ 不经 `latexToUnicode` → CJK PDF 里仍是方框。**补丁**：`degradeScripts(text, font)`（latex-unicode.ts，是 SUP/SUB 的反查降级），在 `doc-definition` 的 `inline()` 里对所有非公式文本 run 调用（段落/标题/列表/表格/引用都经 `inline()`）。按字体把缺字形的字面上下标 → `^x`/`_x`（连续同类并组 `x₁₂`→`x_(12)`），字体支持的（NotoSansSC 的 `²³`）保留。**教训**：font glyph 降级不能只在 LaTeX 转换点做，凡「对话原文文本 → PDF 文本层」的每条出口都要过一遍 font-safe 降级。

* **doc-definition 保持纯函数**：MathJax（重、有状态）经 `opts.renderMath` 回调注入（offscreen 提供），不被 doc-definition 静态 import → vitest 不拉 MathJax。同理高亮/字体逻辑分层。

* **性能**：520 条消息（含 260 代码块高亮 + CJK + 表格）buildDocDefinition 37ms + pdfmake 渲染 560ms ≈ 0.6s。pdfkit 渲染是瓶颈但 sub-second，达标。


## 本项目实战避坑（高保真 Word / docx / M6）

* **✅ docx 的 CJK 不需要内嵌/下载字体（与 PDF 路径相反）**：pdfmake 自己排版、不做字体内回退，所以 CJK 必须按需下载 Noto Sans SC 内嵌（M5）。但 **docx 只在 XML 里记字体名，真正字形由打开它的 Word 用本机字体回退渲染** → 中文「自动就有」，无需下载/内嵌。因此 docx 路径**不调 `degradeScripts`、用全量 `latexToUnicode(tex)`（不传 font）**——那套「按字体真实字形过滤上下标」是 pdfmake 缺字形方框专属的坑，docx 套用反而会把 Word 能渲染的漂亮 Unicode 也降级成 `^x`。**教训**：「字体字形降级」是渲染器是否自带字体回退决定的，pdfmake 要、docx/Word 不要，别跨格式照搬。已知边界：Mac/Linux 版 Word 的 East Asian 主题字体与 Windows 不同，未内嵌 → 字形可能略有差异（可接受；要像素一致须 docx 嵌字体，成本高，留后续）。

* **块公式 PNG 必须在 offscreen 预光栅化后再喂纯函数 builder**：`buildDocx` 要保持纯函数（无 DOM/canvas，vitest 可测），但 docx `ImageRun` 需要在构建时**同步**拿到 PNG 字节，而 SVG→PNG 光栅化（`Image.onload`+canvas）是**异步**的。解法同 PDF 的 `renderMath` 套路但更进一步：offscreen 先 `collectBlockMath` 收集全部块公式 LaTeX、**异步逐个光栅化成 PNG 存进 `Map<latex,png>`**，再把「同步查表函数 `tex=>map.get(tex)`」作为 `renderMath` 注入 builder。**别**想在 builder 内 `await`——那会污染纯函数层、也吃不进 ImageRun。`math-png.ts` 动态 import 隔离 MathJax（与 `pdf/math` 同样懒加载，vitest/MD 路径不拉）。

* **MathJax SVG 光栅化前要补回显式像素尺寸 + 黑色 currentColor**：`texToSvg` 为 pdfmake 把 SVG 的 `width/height/style` 都剥了、只留 viewBox（pdfmake 按 viewBox 缩放）。但 `Image`+canvas 光栅化需要 SVG 有**显式像素尺寸**否则渲染成默认 300×150 或 0。故 `math-png` 里按 viewBox 宽高比 + 显示 pt×(96/72)×SCALE 重新写回 `width/height`，并加 `style="color:#000"`（MathJax path 用 `currentColor` 填充，standalone 光栅化时若不指定可能不可见）。白底 fillRect 避免 Word 深色模式下黑字公式看不见。SCALE=3 超采样防发虚。

* **docx ImageRun v9 必须带 `type:'png'`**：`new ImageRun({ type:'png', data: Uint8Array, transformation:{width,height} })`——v9 的 `IImageOptions` 把 `type` 设为必填判别字段，漏了 TS 直接报错。`transformation` 宽高是**显示像素**（docx 按 96dpi 换 EMU），传超采样后的尺寸会让图变大，所以存「显示 px」而非「SCALE 后 px」。

* **有序列表「编号实例随用随建」才能每个列表从 1 重数**：docx 的编号靠 `Document.numbering.config[]` 里的 `reference` + 段落 `numbering:{reference,level}`。**多个有序列表若共用一个 reference 会连续计数**（第二个列表从上一个的末位 +1 继续）。解法：walker 每遇到一个有序 `ListBlock` 就 `ol-${counter++}` 生成**独立 reference**（各含一个 level0 DECIMAL 配置），该列表所有项用它 → 天然每列表重 1。嵌套有序子列表也各自新 reference + 段落左缩进体现层级（不用 docx 多级编号，省去跨 reference 的 level 协调）。无序列表用内置 `bullet:{level}`（原生支持层级缩进，无需 numbering）。


## 本项目实战避坑（选择性导出 / 页内 UI / M7）

* **选中态对齐靠 `messageKey`，别另造一套 ID**：选择性导出要把「页面 checkbox 的选中态」对应到「抽取出的 ConversationModel 消息」。抽取引擎 `extractConversation` 本就用 `messageKey(el, role)` 做去重 key（Map 键），所以**让选择 UI 对同一消息元素调同一个 `messageKey`**即可天然对齐——过滤只是在采集后 `entries.filter(([key]) => keep(key))`。为此 Adapter 暴露 `messageSelector`+`roleOf`（UI 枚举同一批元素、算同一 key），`messageKey` 从 shared.ts 导出。**教训**：跨「页面 DOM」与「数据模型」对齐时，复用已有的稳定标识，别再发明第二套 ID 体系（否则两边漂移）。

* **❌ 选中模型用单个「selected 集」会漏掉虚拟滚动未挂载的消息**：默认全选若实现成「selected 集装所有已挂载 key、过滤 keep=selected.has(key)」，则 ChatGPT 等**离屏未挂载**的消息从没进过 selected → 导出时被误删（用户期望默认全选含全部）。解法：**两态模型**——`allExcept`(维护 `deselected` 集，选中 = key∉deselected，默认态，未挂载消息天然算选中) / `only`(维护 `selected` 集，选中 = key∈selected，「全不选」后切此态)。`extract({keep})` 逐屏滚动采全后再按当前态过滤，离屏消息同样受控。「已选 N/M」的 M 只能算当前已挂载（导出仍采全），UI 上诚实标注。

* **页内 checkbox 绝对定位需给消息元素临时设 `position:relative`**：checkbox host 用 `position:absolute` 贴在消息左上角，但若消息元素 `position:static`，absolute 会相对更外层定位上下文跑偏。对策：注入时若 `getComputedStyle(el).position==='static'` 则 `el.style.position='relative'` 并**记原值，退出选择模式时还原**（`restorePos` Map）。这是对宿主 DOM 的最小侵入（relative 极少破坏布局），比包裹 wrapper 稳。所有 UI（工具条 + 每个 checkbox）各自挂 **独立 Shadow DOM** 隔离宿主站 CSS。

* **动态消息重注入要 debounce + 幂等 + 忽略自己**：MutationObserver 监听 `document.body` subtree 重注入 checkbox，但**插入 host 本身会再触发 mutation** → 必须 debounce（200ms）且注入幂等（`hosts.has(el)` 跳过、已有 host 不重建），否则自激抖动。退出时断开 observer + 清 timer + 移除所有 host + 还原 position。

* **导出从 content script 触发：直接复用 SW `EXPORT`**：浮动面板「导出选中」走 `chrome.runtime.sendMessage({type:'EXPORT', conversation, format})`——`BackgroundRequest.EXPORT` 已存在，文本走 data URL、pdf/docx 走 offscreen 全部复用。`sendMessage` 照 §五 包 try-catch 收敛 lastError。两个导出入口职责清晰（Popup=全部、页面面板=选中）。

* **❌ 选择性导出的入口别做成「content script 常驻浮动 launcher」**：初版把「选择导出」按钮做成 content script 加载时常驻页面右下角的浮动 launcher。问题（用户实测）：**扩展更新后旧页面 content script 已失联**，必须等用户从 Popup 触发一次操作（如「一键导出」走 `ensureContentScript` 注入）后，新 content script 才加载、launcher 才出现 → 表现为「先导出全部，右下角才冒出选择按钮」，逻辑很怪。**根因**：常驻页内入口的出现时机被 content script 注入时机耦合。**正解**：**入口放 Popup**（`选择导出` 按钮）——Popup 点击时 `ensureContentScript` 保证注入就绪，再 `SET_SELECTION_MODE{on:true}` 让 content script **按需**弹出浮动面板 + checkbox，`window.close()` 关弹窗让用户勾选；退出即移除面板（不常驻）。**教训**：页内 UI 的「出现」若依赖 content script 已注入，就不该作为功能入口；入口放 Popup（有 `activeTab`+`scripting` 可主动注入），页内 UI 只作为被 Popup 唤起的面板。


## 本项目实战避坑（i18n / 多语言 / M12）

* **vue-i18n 跨「Vue 页」与「content script」共用一份**：Vue 三页（Popup/Options/预览）`app.use(i18n)` + 组件 `useI18n()` 的 `t`（对 locale 变化响应式，设置页切语言即时刷新）；content script（`selection.ts` 非 Vue）用 i18n 模块导出的 `t()`（包装 `i18n.global.t`，非响应式但够用——面板每次重渲染时读取）。两边 locale 都在各自上下文初始化时 `applyLocaleSetting(settings.locale)` 设好。

* **`Settings` 引用 `LocaleCode` 必须 `import type`**：`settings.ts` 被 background(SW) 引用；若值导入 `@/shared/i18n` 会把 **vue-i18n 运行时拉进 SW 包**（SW 不需要 i18n）。用 `import type { LocaleCode }` → 类型擦除、零运行时依赖。**教训**：跨层共享类型时，凡被轻量层（SW）引用的模块，对「带运行时的重模块」一律 type-only 导入。

* **自动语言识别用 `chrome.i18n.getUILanguage()` + 归一化回退**：返回如 `zh-CN`/`ar-EG`/`en-US`；`resolveLocale` 去地区后缀取基语言码、在支持集里匹配、匹配不到回退 `en`。`'auto'` 存设置时不固化具体语言（跟随系统变化）；用户手选则存具体码。RTL（`ar`）由 `applyDir` 设 `html[dir=rtl]`，UI 靠 `dir` + logical properties 自动镜像。

* **❌❌ pdfmake/pdfkit 不支持阿拉伯语（复杂文字）整形与 bidi**：阿语字母需按上下文连写（首/中/尾/孤立形）+ 整段 RTL bidi 重排；pdfkit 按 Unicode 码点顺序、孤立形、LTR 输出 → 阿语 PDF **断字且方向错**（嵌入正确字体也救不了——这是 shaping 缺失，不是字体缺失）。正确渲染须在喂给 pdfmake **之前**用 reshaper（如 arabic-reshaper 思路）+ bidi 算法预处理文本。**Word(.docx) 无此问题**——Word 原生整形，设段落 `bidirectional:true`+run `rightToLeft:true` 即可。**教训**：CJK 是「字体缺字形」（下载字体即可）；阿语是「渲染器缺整形能力」（换字体无用，须预整形）——两类 i18n 排版问题根因不同，别混。M12 UI 多语言/RTL 已完成，阿语**导出内容**渲染按此另作一步。


## 本项目实战避坑（Notion API / 联网 / M14）

* **Notion API 必须在 SW 调 + `host_permissions` 绕 CORS**：Notion API 不返回浏览器 CORS 头，普通页面 fetch 会被拦。MV3 里给 `host_permissions:['https://api.notion.com/*']` 后，**扩展上下文（SW / 扩展页）的 fetch 绕过 CORS**（被允许的 host 不强制 CORS）。本品在 **Service Worker** 调（联网层归 SW）；Popup/Options 经 `sendToBackground` 转发。Header：`Authorization: Bearer <token>` + `Notion-Version: 2022-06-28`。

* **❌ 解析 Notion 页面 ID：朴素「首个 32-hex」会被前缀 hex 字符移位**：页面 URL 如 `…/My-Pag**e**-1234…abcdef`，去连字符后 "Page" 的 `e` 是 hex → 朴素 `/[0-9a-fA-F]{32}/` 会从这个 `e` 起匹配出**移位 32 窗口**（`e1234…abcde`），漏掉真 ID。**正解**：Notion ID 在 URL 末段 → 取**最后一段连续 hex（≥32）的末 32 位**（`match(/[0-9a-fA-F]{32,}/g)` 取最后一个 `.slice(-32)`）。已固化进 `tests/notion.test.ts`。

* **Notion 块映射的硬限制**：①单个 rich_text `content` **≤2000 字** → 长段落/代码须切成多个 rich_text item（`richText`/`plainText` 内做）；②单次 create/append **≤100 顶层块** → `exportToNotion` 创建页带前 100 块、余量分批 PATCH `/blocks/{id}/children`；③**嵌套 ≤2 级**、超大表格行数（table 的 row 是 children）可能撞限——深层嵌套列表/巨表是已知边界；④code 块语言是**固定枚举**（不在集合 → `plain text`），highlight.js 名要先别名归一（js→javascript）；⑤equation 块要**合法 KaTeX 语法**，否则 Notion 拒整批。

* **图片别用原生 image 块**：对话图多为平台**临时签名 URL**，Notion 服务端拉外链图常 403 → **会让整批 append 失败**。故 image 映射成「链接段落」（核心块映射本就不含 image，见路线图 P1）。真原生 image 块需稳定公网图，留后。

* **BYOK Token 当密码**：Token 存 `chrome.storage.local`（本地、零上传我方），Options 用 `type=password` 输入框，不随导出消息明文传（SW 从设置读）。限速 `~360ms/req`（≥3 req/s 安全侧）+ 429 读 `Retry-After` 重试。


## 本项目实战避坑（Google OAuth / Drive 上传 / M15）

* **`chrome.identity.getAuthToken` 取 token，`drive.file` 最小权限**：MV3 SW 里 `chrome.identity.getAuthToken({interactive})` 用浏览器已登录的 Google 账号弹同意框拿 access token；client_id 从 `manifest.oauth2.client_id` 读（**不是运行时用户输入**，是开发者在 Google Cloud 建的「Chrome 扩展」型 OAuth 客户端 ID，绑扩展 ID）。scope 只用 **`drive.file`**（仅本应用创建/打开的文件）——避开广 `drive` 范围触发的昂贵 CASA 年度安全评估；`drive.file` 验证轻量。401 时 `removeCachedAuthToken` 清缓存再重新授权重试。

* **上传 .docx 即转 Google 文档：靠 metadata `mimeType`**：Drive `…/upload/drive/v3/files?uploadType=multipart`，**metadata 的 `mimeType` 设 `application/vnd.google-apps.document`**（目标类型）、media part 的 Content-Type 设 docx MIME → Drive 上传时自动把 .docx 转成原生 Google 文档。`fields=id,webViewLink` 拿可打开链接。

* **❌ SW 拿不到离屏 blob URL → docx 字节走 base64 传**：docx 在 offscreen 渲染（M6），`URL.createObjectURL` 的 blob URL **只在离屏上下文有效，SW `fetch` 不了**。故 Google 上传路径让 offscreen 用 `Packer.toBase64String(doc)` 返回 **base64**，SW `atob`→`Uint8Array` 组进 multipart Blob 上传。`sendMessage` 也不能传 ArrayBuffer（JSON 序列化）→ base64 是干净跨上下文方式。

* **multipart/related body 用 Blob 拼**：`new Blob([元数据头串, JSON.stringify(metadata), 媒体头串, bytes(Uint8Array), 结尾串], {type:'multipart/related; boundary=…'})` 作 fetch body；二进制字节直接作 BlobPart（TS 新版 `Uint8Array<ArrayBufferLike>` 与 `BlobPart` 有 lib 版本差异，`as BlobPart` cast）。

* **隐私定位**：OAuth 上传是「扩展→用户自己 Drive 直连」，**不经我方服务器** → 不破「零上传我方」承诺（同 Notion）。opt-in、首次同意框、最小 scope。client_id 是公开值（非密钥），安全靠扩展 ID 绑定 + 用户同意。


## 本项目实战避坑（用户反馈 / 隐私合规红线）

* **❌ 反馈/报错功能绝不能让扩展自动上传对话内容/诊断到我方服务器**：那会**直接打脸「零上传我方」核心卖点 + 隐私政策第 1 条**，且要重写隐私政策、商店审核重新解释数据流。**正解**：扩展只做两件无害的事——①`chrome.tabs.create` 打开官网反馈表单 URL（只带非敏感上下文：版本/平台/语言）②best-effort 把**已匿名**诊断（`collectDiagnostics`，无对话正文）复制到剪贴板。真正的数据收集发生在**网站表单**（归网站隐私政策管，与扩展隐私政策分开），用户**自查后主动粘贴**。**合规逻辑**：扩展零传输 → 扩展隐私政策零负担、商店审核无新增；网站收集 → 网站隐私政策覆盖。**教训**：「导向网站提交」能避开扩展隐私合规负担，但前提是扩展本身不碰数据传输——一旦扩展把内容塞进 URL 参数或 POST 出去，就变成「扩展在传输数据」要披露，红线就破了。诊断走剪贴板（用户可编辑/删敏感内容再贴）而非 URL 参数，正是为此。

* **错误处理**：所有的 `chrome.runtime.sendMessage` 或存储操作，必须包裹 `try-catch`，并且在 catch 中检查 `chrome.runtime.lastError`，防止插件崩溃。
* **安全审计红线**：**严禁生成任何带有 `eval()` 或 `new Function()` 的动态执行代码**。MV3 的 CSP（内容安全策略）极为严格，商店会自动扫描此类安全漏洞并直接拒绝上架。
* **AI 响应缩减指令**：
  * 修改代码时，不要把整个几百行的文件全量打印出来。请仅提供修改的部分（使用 `// ... 保持原有代码不变` 注释替代）。
  * 优先提供可运行的 TypeScript 核心逻辑代码，解释尽量精简。

### 版本号约定

* 发布前统一使用 `0.x` 系列：`0.10`、`0.11`、`0.12`……以此类推。
* **严禁在正式发布前使用 `1.0`**，`1.0` 保留给首次上架 Chrome Web Store 的正式版本。
* `package.json` 的 `version` 字段与 commit 标题的版本标签保持一致。
* **每次有代码改动都必须把 patch 位（最后一位）+1**（如 `0.6.6`→`0.6.7`），便于用户在 `chrome://extensions` 一眼看出扩展确实更新了（版本号打进 manifest + PDF 页脚）。即使是小修一行也要 bump。改完 `package.json` 后须 `npm run build` 让 dist/manifest 同步。里程碑级大功能才进 minor 位（`0.6`→`0.7`）。

### Commit 前的技术文档更新（强制）

**每次 commit 之前，必须先完成以下文档检查，确保踩过的坑不会在后续开发中重复：**

1. **本次开发遇到过「试了不行」的方案？** → 必须在本文件 §四 对应功能区追加一条 `❌ 禁用：…` 条目，写明：失败现象、根本原因、正确替代方案。不得只写「不要用 X」，必须写清楚**为什么不行**。

2. **本次完成了一个里程碑或较大功能？** → 在 `memory/` 目录下新建或更新对应的 `.md` 记录文件，并同步更新 `memory/MEMORY.md` 索引。记录内容包括：实现方案要点、遇到的坑与解法、已知边界。

3. **本次修改了权限、架构分工、技术栈选型？** → 同步更新本文件 §二/§三/§六 中受影响的描述，保证文件始终反映**代码库现状**，而不是历史状态。

> 技术文档与代码同等重要。一个没有记录根因的「禁用」条目，下次遇到相同场景时仍会重试；一个过时的里程碑描述，会导致后续 AI 会话做出基于错误前提的决策。

---

## 六、 开发阶段路线图 (Milestone Roadmap)

> **当前状态（2026-05-29）**：✅ **M3 三平台统一适配完成（V0.4）**。新增 Claude（`[data-testid=user-message]` / `.font-claude-message`）+ Gemini（`user-query` / `model-response` + `.markdown`）适配器，复用共享 `extractByTurns` + `dom-to-blocks` walker（walker 加了跳过 button/svg/aria-hidden 等非内容元素的抗噪）。**导出层（serializers/SW）零改动**——解耦红线验证通过。Popup 放开三平台。`npm run build` 通过。**三平台均已用真实页面 HTML 经 jsdom 验证**：Claude（修选择器 `.font-claude-message`→`.font-claude-response`）、Gemini（修 sr-only「You said」、标题去「Google Gemini」后缀）、ChatGPT。✅ **M5 矢量 PDF 本地导出完成（V0.6，🏆 杀手功能）**：Offscreen Document（`chrome.offscreen`）渲染 pdfmake 矢量 PDF（文字可选可搜）→ Blob URL → SW `chrome.downloads`。覆盖文字/标题/列表/表格/引用 + **代码语法高亮**（highlight.js→着色 run）+ **按需 CJK 字体**（检测中文才下载 Noto Sans SC、CacheStorage 缓存、之后离线）+ **块级公式 MathJax→SVG 矢量** + 分页/页脚。**修复 pdfkit ToUnicode 计数 bug**（CJK PDF 可复制可搜索，见 §四）。520 条消息压测 ~0.6s / 0.7MB。`npm run build` + `npm test` 通过。⚠️ offscreen 渲染（公式视觉、超大文件下载）需真实页面冒烟。✅ **M6 高保真 Word (.docx) 导出完成（V0.7）**：`docx`(9.x) 在 offscreen `Packer.toBlob`→Blob URL→SW `chrome.downloads`。纯函数 `buildDocx`（`shared/docx/doc-builder.ts`，镜像 `doc-definition.ts`，可 vitest 测）覆盖文字/标题/列表(有序编号实例随用随建+无序 bullet+嵌套)/表格/引用/**代码着色**（复用 highlight.js→着色 `TextRun`+等宽+灰底）/行内公式(Unicode)/**块级公式 MathJax→SVG→PNG 内嵌**（offscreen `math-png.ts` 预光栅化，纯函数同步查表注入）。**CJK 不下载/不内嵌字体**——docx 只记字体名、由 Word 本机回退（与 PDF 的内嵌路径相反，故不做 `degradeScripts`）。`npm run build` + `npm test` 通过。⚠️ offscreen 实际 .docx 渲染（公式 PNG 视觉、Word 打开保真）需真实页面冒烟。✅ **M7 选择性导出完成（V0.8）**：**Popup「选择导出」为入口**（点击 → ensureContentScript 注入就绪 → 通知 content script 弹出页面右下角浮动面板 → 关闭弹窗让用户勾选），不再常驻浮动 launcher。浮动面板（Shadow DOM）含全选/全不选 + 格式 chips + 导出选中 + 退出；每条消息 Shadow DOM checkbox + Shift 范围选 + MutationObserver 重注入（`content/selection.ts`）。选中态按 `messageKey` 存内存（两态模型 allExcept/only 兼顾「默认全选含虚拟滚动未挂载消息」与「全不选」），`adapter.extract({keep})` 逐屏采集后按 key 过滤；导出走 content→SW `EXPORT` 复用现有管线。Adapter 暴露 `messageSelector`+`roleOf` 供 UI 枚举同一批消息对齐 key。`npm run build` + `npm test`（79 项）通过。⚠️ 页内面板/checkbox 定位、Shift 选、动态重注入需真实页面冒烟。✅ **M8 自定义文件名 + 设置页 + Popup 完善完成（V0.9）**：`shared/settings.ts`（`chrome.storage.local` 存设置 + 纯函数 `buildBase/buildNameBase` 文件名模板，可 vitest 测）；Options 页（`src/options/`，`options_ui` open_in_tab，@crxjs 自动发现）——文件名模板 `{title}{date}{time}{platform}` + 实时预览 + 默认格式 + 下载子目录，防抖自动保存；SW 导出按模板生成文件名（共用 `{subdir,base}`）；Popup 记忆上次格式 + 设置入口；浮动面板默认格式跟随设置。`npm run build` + `npm test`（89 项）通过。✅ **M9 导出思考过程 / 推理步骤完成（V0.10）**：设置项 `includeThinking`（默认关）；`content/thinking.ts` 通用抽取器（候选选择器 + 文案 toggle 兜底，`excludeSelector` 防把答案误当思考）；三适配器 assistant 在 `includeThinking` 时抽思考块置于答案前；`ExtractOptions.includeThinking` 经 content/index + 浮动面板穿参；Options 页加开关。序列化层 M2 已支持（MD `<details>`、TXT `[思考过程]`、PDF/Word thinking 分支、JSON 原样）。`npm run build` + `npm test`（95 项）通过。⚠️ 思考块选择器 best-effort，**需真实推理模型对话校准**（仅推理模型才有该 UI）。✅ **M10 PDF 高度自定义完成（V0.11）**：`PdfOptions` 扩展 pageSize/margin(narrow·normal·wide)/fontSize(8–16, 标题按比例缩放)/theme(浅·深, 深色整页 background 铺底 + 调色板)/toc(目录列各用户提问、可跳转)/headerMeta(来源时间开关)；`doc-definition` 引入 `Palette` 模块级调色板 + `buildStyles(base)` 动态字号；`Settings.pdf`(嵌套, loadSettings 深合并) → background 透传 RENDER_PDF options → offscreen 注入 font/renderMath；Options 页加 PDF 自定义区。`npm run build` + `npm test`（100 项）通过。⚠️ 深色/TOC/字号真实 offscreen 渲染待冒烟。✅ **M11 轻量导出预览 + 关键字段编辑完成（V0.12）**：独立预览页（`src/preview/`，vite 显式登记）——Popup「预览并编辑后导出」抽取后存 `chrome.storage.local` 再 `tabs.create` 打开；预览页只读渲染（`shared/preview.ts` `previewBodyHtml` 纯函数 HTML，文本全转义）+ 编辑标题/前言/时间戳(datetime-local)/文件名/格式 → 导出应用编辑。模型加 `Conversation.preface`（各序列化器在正文前渲染）；`EXPORT` 加 `filenameBase` 覆盖。`npm run build` + `npm test`（109 项）通过。✅ **M12 界面多语言完成 + RTL（UI 部分）（V0.13）**：vue-i18n（legacy:false）10 语（zh/en/ar/ja/ko/es/fr/de/pt/ru）覆盖 Popup/Options/预览/浮动面板；`shared/i18n/`（`resolveLocale` 归一化回退 + `chrome.i18n.getUILanguage` 自动识别 + `applyDir` 设 `html[dir/lang]` RTL 镜像）；`Settings.locale: 'auto'|码`，设置页语言下拉即时切换。`npm run build` + `npm test`（114 项）通过。✅ **Word 阿语 RTL 完成（V0.13.1）**：`conversationHasArabic` 检测 → docx 默认 run `rightToLeft` + 段落右对齐（Word 原生整形阿语字形，故纯阿语对话即得正确连写+方向+对齐）。⚠️ **PDF 阿语整形仍未做**——pdfmake/pdfkit 不做阿语 shaping+bidi，需 reshaper 管线（见 §四），留作单一插件内的懒加载模块后续。✅ **已加友好拦截（V0.16.1）**：检测到对话含阿语 + 目标 PDF 时，三处入口（Popup/预览/浮动面板）友好提示 `common.arabicPdfUnsupported`「阿语暂不支持 PDF，请用 Word/Markdown」并中止（PNG 走 html2canvas 浏览器整形、阿语正常，不拦）。这样阿语用户不会拿到坏 PDF，可安心进 1.0；阿语 PDF 整形作为 1.x 增强。✅ **新增 DeepSeek 平台（V0.16.2，第 4 个平台）**：`content/adapters/deepseek.ts`——`.ds-message` 为消息、助手正文 `.ds-assistant-message-main-content`(=.ds-markdown，KaTeX 带 annotation 原文 LaTeX)、用户文本 `.fbb737a4`（哈希类，但**角色靠「是否含助手正文容器」判**而非哈希类）；用户纯文本按空行分段。`Platform` 加 `'deepseek'`（TS 强制补全 PLATFORM_NAME/TITLE_SUFFIX）、detectPlatform 加 `chat.deepseek.com`、manifest content_scripts 加该域、index 注册、Popup SUPPORTED+label。**导出层零改动**（解耦红线再次验证）。**真实页面 HTML 经 jsdom 跑真适配器验证通过**（5 条消息顺序/标题/代码/公式/列表均正确）。`tests/fixtures.ts` 加合成 `DEEPSEEK_HTML` 回归。`npm test`（132 项）+ build 通过。✅ **新增 Grok 平台（V0.16.3，第 5 个平台）**：`content/adapters/grok.ts`——消息 `.message-bubble`；**角色靠用户气泡的 `bg-surface-l1` 背景类判**（user/assistant 正文都在同名 `.response-content-markdown`，不能靠正文容器）；助手「Thought for Xs」推理在外层 `.thinking-container`（在正文容器之外）→ 从正文抽取天然排除思考、`includeThinking` 时从 `.thinking-container` 抽回。块公式无 `.katex-display`、是 `<p>` 内嵌 `.katex`（annotation 原文 LaTeX）→ walker 当行内 `$..$`。`Platform` 加 `'grok'`、detectPlatform 加 `grok.com`、manifest 加该域、注册。**导出层零改动**。**真实 HTML 经 jsdom 验证通过**（18 条消息完美交替、思考未泄漏、代码/公式正确）。合成 `GROK_HTML` 回归。`npm test`（134 项）+ build 通过。**现支持 5 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok。** ✅ **新增 Perplexity 平台（V0.16.4，第 6 个）**：`content/adapters/perplexity.ts`——答案引擎，回合=「提问→答案」；用户提问 `.group/query`、答案 `.prose`（混合选择器 + roleOf 判别，两者 DOM 顺序交替）；块公式用 `.katex-display`（annotation 原文 LaTeX）→ walker 块公式 `$$`。`Platform` 加 `'perplexity'`、detectPlatform 加 `perplexity.ai`、manifest 加该域、注册。**导出层零改动**。**真实 HTML 经 jsdom 验证通过**（10 条消息完美交替、代码/块公式/标题/列表正确）。合成 `PERPLEXITY_HTML` 回归。`npm test`（136 项）+ build 通过。已知边界：引用源以内联文本（如「pandas.pydata+1」）呈现、非链接脚注（后续可用 `data-pplx-citation-url` 增强）；`.prose` 是通用 Tailwind 类，个别页面可能误命中。**现支持 6 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity。** ✅ **新增豆包平台（V0.16.5，第 7 个，字节）**：`content/adapters/doubao.ts`——消息 `[data-message-id]`；**角色靠用户气泡含 `.whitespace-pre-wrap`（纯文本输入）判**；助手正文 `[data-render-engine]`（渲染 Markdown）。`Platform` 加 `'doubao'`、detectPlatform 加 `doubao.com`、manifest 加该域、注册。**导出层零改动**。**真实 HTML 经 jsdom 验证**（6 条消息完美交替、标题/列表/代码/表格正确）。**❌ 已知硬伤：豆包 KaTeX 只渲染 `.katex-html` 视觉，无 `annotation`、无 `katex-display`、DOM 里无 LaTeX 源**（实测 `\frac{`/`\sqrt{`=0，之前 grep 的 `frac` 是 CSS `--tw-numeric-fraction` 误命中）→ **公式无法还原 LaTeX，复杂分式/根号导出会错乱**（简单公式基本可读）；非公式内容（绝大多数对话）完全正常。合成 `DOUBAO_HTML` 回归（测非公式部分）。`npm test`（138 项）+ build 通过。**现支持 7 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包。** ✅ **新增 Kimi 平台（V0.16.6，第 8 个，月之暗面）**：`content/adapters/kimi.ts`——消息 `.segment-container`；**角色靠用户含 `.user-content` 判**（助手含 `.markdown`）；用户文本从 `.user-content` 抽取（排除旁边 `.segment-user-actions` 的 Edit/Copy/Share 按钮噪声）；助手正文 `.markdown`（代码块带语言）。注册同 checklist。**导出层零改动**。**真实 HTML 经 jsdom 验证**（14 条消息完美交替、用户文本干净、代码带语言 ```python/```bash 正确）。**❌ 公式同豆包硬伤**：Kimi KaTeX 无 annotation/无 katex-display/无 LaTeX 源 → 公式导出会错乱，非公式正常。合成 `KIMI_HTML` 回归。`npm test`（140 项）+ build 通过。**现支持 8 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi。** ✅ **新增 Mistral Le Chat（V0.16.7，第 9 个）**：`content/adapters/mistral.ts`——**用 `data-message-author-role`（与 ChatGPT 同款约定）判角色**；助手正文 `[class*="markdown"]`、用户 `.whitespace-pre-wrap`（排除旁边时间戳兄弟）；**KaTeX 带 annotation + katex-display → 公式完整（块公式 `$$`、原文 LaTeX）**，比豆包/Kimi 好。注册同 checklist。**导出层零改动**。**真实 HTML 经 jsdom 验证**（14 条完美交替、标题回退首条提问、用户文本无时间戳、代码带语言、块公式正确）。合成 `MISTRAL_HTML` 回归。`npm test`（142 项）+ build 通过。**现支持 9 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral。** ✅ **新增通义千问（V0.16.8，第 10 个，阿里）**：`content/adapters/qwen.ts`——混合选择器，用户 `[class*="message-select-wrapper-question"]`(正文 `question-text-card`)、助手 `[class*="message-select-wrapper-answer"]`(正文 `markdown-pc-special-class`，KaTeX 带 annotation)；哈希后缀类用属性子串选择器。`data-role` 是图标的、不可用。**站点名「千问-阿里 AI 助手」加入 GENERIC_TITLE → 回退首条提问**。注册同 checklist。**导出层零改动**。**真实 HTML 经 jsdom 验证**（14 条完美交替、标题回退、代码/公式正确）。合成 `QWEN_HTML` 回归。`npm test`（144 项）+ build 通过。**🎉 现支持 10 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral / 通义千问。国内外主流通吃。** ✅ **新增 Obsidian 导出（V0.17，第三个「集成」目标，本地优先）**：`shared/obsidian.ts buildObsidianUri`（纯函数）→ Popup「导出到 Obsidian」用 `obsidian://new?vault&name&content` URI **直接在用户 Obsidian 里建笔记**——**零 OAuth、零联网、零第三方插件、零额外权限**（仅触发自定义协议），最贴合隐私优先定位。长对话（URI 超 8000 字符协议上限，CJK encode 膨胀更快）自动降级为下载 .md（放进 vault 同样可用）。设置加可选 vault 名；10 语 i18n。`npm test`（149 项）+ build 通过。⚠️ obsidian:// 协议跳转待真机冒烟（需装 Obsidian 桌面版）。其它云目标（OneDrive/Dropbox/WebDAV）按用户决策留后。✅ **新增用户反馈（V0.17.1）**：Popup 底部 + 设置页加「💡 提建议」「🐛 报告问题」→ `shared/feedback.ts buildFeedbackUrl`（纯函数）打开官网**共享**反馈页 `browserextensions.co/feedback?type=feature|bug&app=aichatsnapper&v&platform&lang`（所有扩展共用一个入口，靠 `app` 参数区分来源）。**关键合规设计：扩展只「开网页 + 把匿名诊断放剪贴板」，零数据传输到我方服务器 → 不破「零上传我方」核心承诺、扩展隐私政策零负担**（数据收集发生在网站，归网站隐私政策管）。报告问题时 best-effort 复制现有 `collectDiagnostics`（已匿名、无对话正文）到剪贴板，用户在表单**自查后主动粘贴**；URL 只带非敏感上下文（版本/平台/语言）。10 语 i18n。`npm test`（153 项）+ build 通过。⚠️ 官网反馈页待建（URL 占位）。✅ **M13 图片/长图分享卡片完成（V0.14）**：`shared/preview.ts buildCardHtml`（自包含内联样式卡片，复用 `previewBodyHtml`，含品牌署名）→ offscreen `renderImage`（**渲我们自己的干净 HTML，html2canvas 动态 import**，2x 超采样 → PNG blob）→ SW `chrome.downloads`。**绕开当年截任意网页的 html2canvas 坑**（受控 HTML、内联 hex 色不触发 Tailwind oklch 问题）。Popup/预览/设置加 PNG 档（grid-cols-6）。`npm run build` + `npm test`（119 项）通过。⚠️ offscreen html2canvas 实际渲染待真实冒烟（含超长对话 canvas 高度上限）。✅ **M14 Notion 原生块集成完成（V0.15，首个联网功能）**：BYOK（用户配 Internal Integration Token，本地存、零上传我方）。`shared/notion/blocks.ts`（纯函数 ConversationModel→Notion 原生块：paragraph/heading/code(语言映射)/list(嵌套)/table/quote/equation/思考 toggle/图片链接；内联→rich_text 含注解+inline equation+2000 字切片）+ `shared/notion/client.ts`（SW 跑：fetch + ~3req/s 限速 + 429 重试 + ≤100 块分批 append；test/search/createPage/parsePageId）。新增 host 权限 `https://api.notion.com/*`（扩展请求绕 CORS）。Options 加 Notion 卡片（Token + 测试连接 + 父页面 search 下拉/手动粘贴 URL）；Popup 加「导出到 Notion」（配好才显示）。10 语 i18n。`npm run build` + `npm test`（130 项）通过。✅ Notion 真实 Token 联调通过。✅ **M15 Google Docs 一键上传完成（V0.16，第二个联网功能）**：**改为真·一键 OAuth 直传**（用户拍板：要一键、不要手动过渡）。`chrome.identity.getAuthToken`（scope 最小权限 `drive.file`）取 token → 离屏渲 docx 返回 base64 → SW `multipart` 上传 Drive 且 `mimeType=application/vnd.google-apps.document` **上传即自动转原生 Google 文档** → 返回 webViewLink。`shared/gdocs/client.ts`（401 清 token 重授权重试）；manifest 加 `identity` 权限 + `oauth2{client_id(占位待填), scopes:[drive.file]}` + host `googleapis.com`；offscreen 加 `RENDER_DOCX_B64`(Packer.toBase64String)；SW `EXPORT_GDOCS`；Popup「导出到 Google Docs」一键。**隐私不破承诺**——扩展→用户自己 Drive 直连、不经我方服务器（同 Notion 性质）。10 语 i18n。`npm run build` + `npm test`（130 项）通过。⚠️ **需用户在 Google Cloud 建 OAuth 客户端填 `manifest.ts` 的 `GOOGLE_OAUTH_CLIENT_ID` 才能联调**（同 Notion Token 的一次性设置）。

> 🎉 **所有 P0 + P1 功能（M0–M15）已完成（V0.16）**。剩余：① PDF 阿语整形（M12 续，懒加载模块，可选）；② **→ 1.0 收尾**（全功能回归 + 500+ 轮压测复测 + 隐私零上传承诺写入官网/商店描述 + 商店素材）。1.0 之后：CSV/Excel(1.x)、跨平台合并导出(1.5)、AI 摘要(2.0)。

> **跨插件复用决策（与用户对齐）**：另有 Web Snapper（整页捕获插件，`C:\My_Works\PageCatcher`，同栈 Vite+TS+Vue+MV3）。**两者导出引擎是两套不同哲学**——Web Snapper=栅格截图快照（capture.ts 逐屏拼图 + glyphless 隐形文本层 PDF）、本品=矢量从模型重排（pdfmake/docx）；故高层导出器**不可直接互换**，真正可共享的是【基础设施(settings/i18n/filename/branding/license/history/Shadow DOM) + 截图引擎 + 交叉的矢量序列化器】。**方针**：两者都在开发中 → **现在机会式搬模块、不搬架构**（M13 本可搬 Web Snapper 截图引擎，但因本品渲自有干净 HTML、html2canvas 够用，未搬）；**先做完 AI Chat Snapper（→1.0）**；**回到 Web Snapper 复盘时才正式建 shared core 双向打通**（届时把本品 10 语 i18n + 矢量导出给 Web Snapper、本品引用其截图引擎/history/branding）。
>
> **离线承诺微调（已对齐）**：核心导出 + 拉丁文 100% 离线、对话数据零上传；**CJK/阿语字体首次按需下载并永久缓存**（仅下载公共字体文件、不含用户数据），而非全部打包。
>
> *M4 偏离说明*：原计划「Playwright 每日跑真实平台」因需登录态、CI 存凭证不现实而**未做**；改为 jsdom fixture 回归 + 真实用户失败上报作为线上监控机制。Playwright（加载扩展跑本地 fixture 页）可作为后续可选增强。
>
> **路线图微调（已与用户对齐）**：highlight.js 代码着色 tokenize 层、KaTeX→SVG/PNG 渲染管线**下沉到 M5(PDF)/M6(Word) 各自的真实消费点**——MD/TXT 只需原文 `$..$` LaTeX + ```lang 围栏，无需渲染（符合代码克制）。CJK 在 MD/TXT 靠 UTF-8 自动保真，字体内嵌是 PDF 专属问题（M5）。
>
> 下表为按依赖关系排定的 0.x 路线图。用户拍板「大 v1」——**所有 P0 + P1 功能压进首发 1.0**；P2（CSV/Excel）、跨平台合并导出、智能摘要留到 1.0 之后。每完成一个里程碑，按 §五 规则更新本节状态、补 `memory/`、迁坑到 §四。

### 框架与技术定档

* **界面框架**：**Vue 3 (SFC)**（已拍板，删去 React）。
* **构建**：Vite 6 + `@crxjs/vite-plugin` + Tailwind + TypeScript 严格模式 + MV3。
* **PDF**：`pdfmake` 纯矢量（文字可选可搜），全部字体 / 库打包进扩展，100% 离线。
* **Word**：`docx.js`。**公式**：KaTeX（MD 保留原文 LaTeX / PDF 用 SVG / Word 用 PNG / Notion 用 equation 块）。**代码着色**：highlight.js（tokenize 一次，PDF/Word 共享）。**图片**：html2canvas（页面/Popup 上下文）。

### 架构主线（贯穿全程，是整个产品的技术地基）

```
各平台 DOMAdapter            统一 ConversationModel              各格式 Serializer
(页面注入、DOM 抽取)   ──→   (block 级内容模型，对外唯一数据格式)  ──→   MD / TXT / JSON / PDF / Word / Notion / 图片 …
```

* **导出层与平台完全解耦**：新增平台只动 Adapter，新增格式只动 Serializer，两者经 ConversationModel 中转，互不感知。
* **格式保真引擎**（代码块 / 表格 / 列表 / 公式 / CJK）是被所有 Serializer 共享的底层能力，不是某个格式的私有逻辑。
* **关键依赖链**：`ConversationModel` 是一切的根 → 必须最先定稿；`格式保真引擎` 在基础文本格式（M2）成型，PDF/Word（M5/M6）复用；`Adapter 监控`（M4）在三平台齐全后立即建，护住长期可维护性。

### 里程碑（V0.1 → V0.16 → 1.0；版本号为递增 minor，`0.10` 紧接 `0.9`）

**M0 — 脚手架与三层骨架（V0.1）✅ 完成**
* Vite + @crxjs + Vue 3 + Tailwind + TS 严格模式跑通；MV3 manifest 骨架；content / SW / popup 三层 + 类型化消息通道 + 统一 `try-catch`/`lastError` 错误约定。
* *判据*：扩展可加载，Popup 可开，三层消息互通。
* *实现*：`src/manifest.ts`（三平台 content_scripts，权限 activeTab/scripting/downloads/storage）、`src/shared/messages.ts`（`ContentRequest`/`BackgroundRequest` 判别联合 + `sendToTab`/`sendToBackground` 收敛错误）、`src/background/index.ts`、`src/content/index.ts`、`src/popup/{App.vue,main.ts,index.html,style.css}`。构建产出已验证；浏览器内「加载已解压扩展」的人工冒烟测试待用户执行。

**M1 — ConversationModel + ChatGPT Adapter + JSON 导出（V0.2）✅ 完成（待真实页面冒烟）** — 行走骨架
* 定稿 `ConversationModel` TS 接口（block 级内容模型：role / 有序内容块）；ChatGPT DOMAdapter 抽取真实对话；JSON Serializer（直接序列化模型，对外统一数据格式）；Popup「一键导出全部」→ JSON 下载。
* *判据*：ChatGPT 真实对话 → 正确 ConversationModel → JSON 落盘，端到端打通。
* *实现*：`shared/conversation.ts`（完整 ContentBlock 判别联合，M1 填子集、未识别降级 html）、`content/dom-to-blocks.ts`（三平台共享的 DOM→blocks walker，内联转 Markdown、KaTeX 取 `annotation` 原始 LaTeX）、`content/adapters/{types,chatgpt,index}.ts`、`shared/serializers/{index,json}.ts`（可扩展注册表）、SW `doExport`（data URL 下载，`AIChatSnapper/` 子目录）。详见 memory `m1-conversation-model.md`。
* *已知边界*：超长对话 JSON 走 data URL 可能撞 Chrome 下载体积上限（SW 无 `URL.createObjectURL`，留待后续 offscreen/分块）；ChatGPT code 语言仅从 `language-*` class 取，缺失则 null。

**M2 — 格式保真引擎 + Markdown + TXT（V0.3）✅ 完成（待真实页面冒烟）**
* 内容块模型定稿：paragraph / heading / code(含语言) / list(嵌套) / table / blockquote / formula(行内+块, 原文 LaTeX) / image / link。MD Serializer（带语言代码围栏、表格、原文 LaTeX 供 Obsidian/Typora 复渲）+ TXT Serializer（去格式）。
* *判据*：代码块/表格/列表/公式/CJK 在 MD/TXT 中保真；MD 在 Obsidian/Typora 复渲正确。
* *实现*：`serializers/{markdown,txt,common}.ts`；块模型 `ListItem.sublist?: ListBlock`（保留嵌套列表有序性）；MD 反引号防撞围栏、CommonMark 按标记宽度对齐嵌套列表、GFM 表格转义 `|`/`\n`；Popup 三档格式选择器（M8 做记忆上次 + 设置页）。纯函数序列化器已 Node 验证。
* *调整*：highlight.js / KaTeX 渲染层不在 M2，下沉至 M5(PDF)/M6(Word) 真实消费点。

**M3 — 多平台 Adapter：Claude + Gemini（V0.4）✅ 完成（三平台真实页面验证通过）**
* Claude + Gemini DOMAdapter；固化 Adapter 抽象；各平台 fixtures。**导出层零改动**作为解耦验证。
* *判据*：三平台真实对话都产出统一 model，MD/TXT/JSON 一致，导出层未动一行。
* *实现*：`adapters/shared.ts`（`extractByTurns`：混合选择器+roleOf+contentRootOf 三件套同构抽取 + `cleanTitle`）；`adapters/{claude,gemini}.ts`（best-effort 选择器，容错 `canExtract`）；walker 加 `SKIP_TAGS`（button/svg/script/style/aria-hidden/role=button）抗噪。**serializers/SW 一行未动**，解耦验证通过。各平台 fixtures 留到 M4 与 Playwright 一起做。
* *已知边界*：Claude/Gemini 类名混淆、改版脆弱；Claude 助手容器可能含动作按钮（已靠 SKIP_TAGS 缓解）；代码语言仅从 `language-*` class 取，Claude/Gemini 用 header 标语言时取不到 → 留待 M4 后按真实 DOM 调。

**M4 — Adapter 自动化监控 + 解析失败上报（V0.5）✅ 完成**
* Playwright E2E：每日 CI 跑三平台导出并告警；解析失败时 UI 明确报错 + 「帮助我们改进」按钮（知情同意上报匿名化 DOM 片段）；fixture 回归测试。
* *判据*：CI 每日跑通三平台；模拟 DOM 改版能触发告警；失败 UI 报错 + 上报流程通。
* *实现*：`vitest` + jsdom，`tests/fixtures.ts`（三平台脱敏合成 DOM）+ `tests/{adapters,serializers}.test.ts`（14 项）；`content/diagnostics.ts` 匿名化（文本→`·text(N)`、剥敏感属性、留结构，60KB 截断）；Popup 失败检测 + 「复制诊断信息」（剪贴板/降级下载）；`.github/workflows/ci.yml`（push/PR 跑 build+test）。
* *偏离*：「Playwright 每日跑真实平台」需登录态、CI 存凭证不现实 → 改 jsdom fixture 回归 + 用户失败上报作监控；真实改版的发现靠用户上报匿名诊断。Playwright（本地 fixture 页 + 加载扩展）作后续可选增强。

**M5 — 矢量 PDF 本地导出（🏆 杀手功能）+ 离线/隐私地基（V0.6）✅ 完成（待 offscreen 视觉冒烟）**
* pdfmake；代码块 highlight.js token → 着色 run；块公式 MathJax→SVG→pdfmake；CJK 字体**按需下载+缓存**（非全打包，见离线承诺微调）；核心导出 0 上传、纯本地沙盒。
* **发布门槛：500+ 轮长对话性能压测必须通过** → 520 条消息 buildDocDefinition 37ms + pdfmake 渲染 560ms ≈ 0.6s / 0.7MB，**达标**。
* *判据*：三平台长对话导出矢量 PDF，文字可选可搜，代码/公式/CJK/表格保真，压测达标。
* *实现*：`offscreen/`（renderPdf：CJK 检测→ensureCjkFont→buildDocDefinition→pdfmake getBlob→blob URL）、`shared/pdf/{doc-definition,math}.ts`、`shared/{inline,highlight,cjk}.ts`；`background` ensureOffscreen + doExportPdf；pdfmake 0.2.23 锁定 + vite alias + patch-package 修 ToUnicode。详见 §四 与 memory `m5-vector-pdf.md`。
* *已知边界*：inline `$..$` 公式在 PDF 仍是文本（pdfmake 不支持行内 SVG）；代码暂无等宽字体（默认字体着色）；offscreen 实际渲染/超大文件下载待真实冒烟。

**M6 — 高保真 Word (.docx) 导出（V0.7）✅ 完成（待 offscreen 视觉冒烟）**
* `docx`(9.x)；代码块复用 M5 的 highlight.js token → 着色 `TextRun` 序列（等宽 Consolas + 灰底）；块级公式 MathJax→SVG→PNG 内嵌（行内公式转 Unicode，按拍板决策不做行内图片）；表格/列表(有序编号实例随用随建+无序 bullet+嵌套)/标题/引用。一举支撑 Word 与后续 Google Docs 两个场景。
* *判据*：三平台导出 .docx，Word 打开格式保真，代码着色、公式图、表格正确。
* *实现*：纯函数 `shared/docx/doc-builder.ts`（镜像 `doc-definition.ts`，无 DOM/canvas，可 vitest 测）+ offscreen-only `shared/docx/math-png.ts`（SVG→canvas 光栅化，动态 import 隔离 MathJax）；offscreen `renderDocx`（收集块公式→预光栅化 Map→`buildDocx` 同步查表→`Packer.toBlob`→blob URL）；`background.doExportDocx` + `OffscreenRequest` 加 `RENDER_DOCX`；Popup 加 Word 档。详见 §四 与 memory `m6-docx.md`。
* *已知边界*：CJK 靠 Word 本机字体回退（未内嵌字体，Mac/Linux 端 East Asian 主题字体可能不同）；图片块暂以链接占位（真实内嵌待后续切片）；公式行内仍是文本；offscreen 实际 .docx 渲染待真实冒烟。

**M7 — 选择性导出（Checkbox 多选 + Shift 范围）（V0.8）✅ 完成（待真实页面冒烟）**
* Content Script 注入 Shadow DOM Checkbox；Shift+点击范围选择；MutationObserver 处理动态加载消息重注入；导出管线按选择过滤 ConversationModel。
* *判据*：长对话可勾选部分消息、Shift 选范围，动态消息正确重注入，导出仅含选中。
* *实现*：**入口在 Popup「选择导出」按钮**（点击→ensureContentScript 就绪→`SET_SELECTION_MODE{on:true}`→`window.close()` 让用户在页面勾选）。`content/selection.ts` 单例控制器（`initSelectionUI` 只建不显示、`setSelectionMode(on)` 进/出）；浮动面板（Shadow DOM，全选/全不选 + 格式 chips + 导出选中 + 退出）按需挂载、退出即移除（不常驻 launcher）。选中两态模型 `allExcept`(deselected 集)/`only`(selected 集) 兼顾默认全选(含虚拟滚动未挂载)与全不选；`adapter.extract({keep})` 在 `shared.ts` 采集后排序前按 `messageKey` 过滤；Adapter 暴露 `messageSelector`+`roleOf`（导出 `messageKey`）供 UI 枚举同一批消息对齐。导出 content→SW `EXPORT` 复用现有序列化/offscreen 管线（messages 仅加 `SET_SELECTION_MODE` 请求 + `SELECTION_MODE` 响应）。详见 §四 与 memory `m7-selective-export.md`。
* *已知边界*：工具条/checkbox 绝对定位依赖给消息元素临时设 `position:relative`（退出还原），个别站点布局可能轻微偏移；ChatGPT 虚拟滚动下「已选 N/M」的 M 仅计当前已挂载（导出仍逐屏采全）；页内 UI 视觉/交互待真实冒烟。

**M8 — 自定义文件名 + 设置页 + Popup 完善（V0.9）✅ 完成（待真实页面冒烟）**
* Options 页（Vue，open_in_tab）+ settings 落 `chrome.storage.local`；文件名模板 `{title}{date}{platform}`，默认取对话标题；Popup 格式选择器 + 记住上次格式 + 一键导出全部打磨；多文件共用 `buildNameBase`。
* *判据*：设置持久化；文件名模板生效；Popup 按上次格式一键导出。
* *实现*：`shared/settings.ts`（`Settings{lastFormat,filenameTemplate,subdir}` + `DEFAULT_SETTINGS` + `loadSettings/saveSettings` 收敛 lastError + 纯函数 `buildBase`(模板替换 {title}{date}{time}{platform}，时间取 `conv.capturedAt` 不漂移)/`buildNameBase`/`sanitizeFilename`）；`src/options/{index.html,main.ts,App.vue}`（`options_ui` open_in_tab；模板输入 + 变量插入按钮 + 实时预览 + 默认格式 + 子目录，防抖自动保存「已保存✓」）；`background` 用 `buildNameBase` 生成三类导出文件名（共用 `{subdir,base}`）；Popup 加 `setFormat`(存 lastFormat) + onMounted 恢复 + 「设置」按钮 `openOptionsPage()`；`selection.ts` `setDefaultFormat` 跟随设置、面板选格式也回存。详见 memory `m8-settings.md`。
* *已知边界*：模板变量固定 4 个（{title}{date}{time}{platform}）；子目录单层（去斜杠防穿越）；PDF 高级自定义（字体/边距/页大小/TOC）留 M10；Options 页交互待真实冒烟。

**M9 — 导出 Deep Research / Reasoning Steps（V0.10）✅ 完成（待真实推理页校准）**
* 各 Adapter 识别折叠的推理块 / Research 块并抽取；作为可选导出段落（设置/预览中开关）。
* *判据*：三平台（含推理块的模型）能识别并可选导出完整思考过程。
* *实现*：设置 `includeThinking`（默认关，思考是中间过程）；`content/thinking.ts` `extractThinking(el, {selectors, excludeSelector})`——①按平台候选选择器试（Claude `[class*="thinking"]` 等、ChatGPT `[*="reasoning"]`、Gemini `model-thoughts`）②文案 toggle 兜底（按钮/摘要文字匹配 `思考|推理|reasoning|deep research`，取关联内容区）③`excludeSelector`(Claude `.standard-markdown`/ChatGPT·Gemini `.markdown`) 防把最终答案误当思考；三适配器 assistant 在 `includeThinking` 时抽思考块 unshift 到答案前；`ExtractOptions.includeThinking` 经 `content/index`(读 settings) + 浮动面板穿参。序列化层 M2 即已支持。详见 §四 与 memory `m9-thinking.md`。
* *已知边界*：思考块只在推理模型对话出现，选择器 best-effort、随上游改版脆弱（M4 监控）；当前无真实推理页 fixture，靠合成 DOM 测通路 + 真实页面校准；与 Claude「默认从 `.standard-markdown` 排除思考」是一体两面（默认排除、开启时按 `excludeSelector` 在其外单独抽回）。

**M10 — PDF 高度自定义（V0.11）✅ 完成（待 offscreen 视觉冒烟）**
* 字体 / 边距 / 页面大小 / 深浅色 / 目录(TOC) / 时间戳；基于 pdfmake docDefinition 配置层，常用预设 + 高级面板。
* *判据*：PDF 配置面板生效，预设 + 高级项齐全，目录可跳转。
* *实现*：`PdfOptions` 加 `pageSize/margin/fontSize/theme/toc/headerMeta`；`doc-definition` 模块级 `Palette`(LIGHT/DARK，块构建期统一取色) + `buildStyles(base)`(按 base/10 缩放标题/角色/正文字号) + `MARGINS`/`PAGE_WIDTH` 预设（contentWidth 据页宽-边距算，分隔线/TOC 跟随）；深色用 pdfmake `background` 每页铺 rect；TOC 用 `{toc:{title}}` 节点 + 各用户提问角色行 `tocItem:true`(文本=角色+提问摘要≤40字)；headerMeta 控制来源/时间/模型元信息行。`Settings.pdf` 嵌套 + `loadSettings` 深合并（浅合并会因旧存档缺字段丢默认）；`background.doExportPdf(…, pdf)` 透传 `RENDER_PDF` options，offscreen 再叠 font(CJK 检测)/renderMath；Options 页 PDF 自定义区（页面大小/边距/主题/字号 range/目录/元信息），防抖自动保存。详见 memory `m10-pdf-custom.md`。
* *已知边界*：字体仅 Roboto/NotoSansSC（按 CJK 检测，未开放任意字体选择）；TOC 仅列用户提问；深色主题代码块/表格底色已适配，但真实 offscreen 渲染（深色铺底、TOC 跳转、字号）待冒烟。

**M11 — 轻量导出预览 + 关键字段编辑（V0.12）✅ 完成（待真实页面冒烟）**
* 只读预览渲染 + 编辑文件名/标题/前言/时间戳等元数据（v1 范围；CodeMirror 全文编辑留 v2）。
* *判据*：导出前可预览，可改文件名/标题/前言/时间戳。
* *实现*：独立预览页 `src/preview/{index.html,main.ts,App.vue}`（不在 manifest → vite `rollupOptions.input` 显式登记）；Popup「预览并编辑后导出」→ `extractActive()` 抽取 → 存 `chrome.storage.local.previewPayload{conversation,format}` → `chrome.tabs.create(getURL(preview))` → `window.close()`。预览页 onMounted 读 storage 渲染：左栏编辑（标题/前言 textarea/时间戳 datetime-local↔ISO/文件名/格式 chips），右栏只读预览（`shared/preview.ts previewBodyHtml` 纯函数 blocks→HTML，**文本全 `esc` 转义防注入**，`v-html` 仅渲染本扩展生成的结构）。导出：编辑后的 `Conversation{title,capturedAt,preface}` + `EXPORT{filenameBase}` → SW。模型加 `Conversation.preface?`（MD/TXT/PDF/Word 在正文前渲染、JSON 原样）；`EXPORT.filenameBase?` 覆盖模板文件名（SW `sanitizeFilename` 兜底）；`buildBase` 用于预览页默认文件名。详见 memory `m11-preview.md`。
* *已知边界*：仅 Popup「导出全部」走预览（选择导出/浮动面板仍直导）；预览为近似 HTML（非 PDF/Word 像素级），公式行内转 Unicode；CodeMirror 全文编辑留 v2；预览页交互待真实冒烟。

**M12 — 界面多语言 + 阿拉伯语 RTL（V0.13）🟡 UI + Word 阿语完成；PDF 阿语整形待续**
* i18n（vue-i18n）；CSS logical properties + 动态 `html[dir]`；PDF 内嵌 Amiri/Noto Naskh Arabic + RTL 方向；Word 段落 bidi。字体打包进扩展。
* *判据*：多语言切换；阿语 RTL 在 UI / PDF / Word 三处都正确。
* *实现（UI 部分，已完成）*：`shared/i18n/{index,messages}.ts`——`createI18n(legacy:false)` + 10 语目录（en 为模式基准，`tests/i18n.test.ts` 校验各语 key 完全一致）；`resolveLocale(raw)` 把 `zh-CN→zh`/`ar-EG→ar` 归一化、匹配不到回退 en；`detectUILanguage()` 优先 `chrome.i18n.getUILanguage()`；`applyDir(locale)` 设 `html[dir=rtl/ltr][lang]`；`applyLocaleSetting('auto'|码)`。Vue 三页 `app.use(i18n)` + onMount 前应用语言；content script `selection.ts` 用导出的 `t()`（非 Vue）。`Settings.locale` 默认 `'auto'`，Options 加语言下拉（含「跟随系统」）即时切换。四处 UI 文案全部走 `t()`。
* *Word 阿语（已完成，V0.13.1）*：`shared/cjk.ts` 加 `conversationHasArabic`（与 CJK 共用块遍历器，含 title/preface）；`doc-builder` 检测到阿语 → `Document.styles.default.document` 设 `run.rightToLeft:true` + `paragraph.alignment:RIGHT`（一处搞定全篇）。Word 原生整形阿语字形，故纯阿语对话即正确连写+RTL+右对齐。docx 默认段落样式不支持 `bidirectional`（那是逐段属性），混排段落 bidi 基方向细节留待逐段精修。`tests/script-detect.test.ts` 验证检测 + 阿语 docx 可 pack。
* *未完成（PDF 阿语整形）*：**pdfmake/pdfkit 不做阿语字形整形(contextual shaping)+bidi 重排**——直接渲染阿语会断字 + 方向错（嵌字体也救不了），需 reshaper + bidi 预处理管线。按拍板决策**不拆独立插件**：作为单一插件内「检测到阿语内容 → 动态 import 整形模块 + 按需下载 Noto Naskh 字体」的懒加载能力后续做（主线零负担，同 CJK 按需路径）。详见 §四 与 memory `m12-i18n.md`。

**M13 — 导出为图片 / 长图分享卡片（V0.14）✅ 完成（待 offscreen 视觉冒烟）**
* html2canvas（页面/Popup 上下文）渲长图 + 基础分享卡片模板；免费版带品牌署名。
* *判据*：对话渲染为长图，基础模板可选。
* *实现*：`shared/preview.ts buildCardHtml(conv, {width,theme,branding})`——纯函数产出**自包含内联样式**的分享卡片 HTML（头部标题/平台/时间 + 可选前言 + 复用 `previewBodyHtml` 正文 + 免费版署名行）；offscreen `renderImage`：离屏 DOM（`position:fixed;left:-99999px` 参与布局但不可见）注入卡片 HTML → **html2canvas 动态 import**（仅图片导出时拉，隔离）→ `scale:2` 超采样 → `canvas.toBlob('image/png')` → blob URL → SW `chrome.downloads`。`ExportFormat` 加 `'image'`（二进制，路由 `doExportImage`，theme 跟随 `settings.pdf.theme`）；`RENDER_IMAGE`/`IMAGE_RENDERED` 消息；Popup/预览/设置加 PNG 档。
* *关键决策*：走「**渲我们自己生成的干净 HTML**」而非截 live 聊天页——受控环境绕开 Web Snapper 当年截任意网页的 html2canvas 坑（跨域图/复杂 CSS）；卡片用**内联 hex 色**，不触发 Tailwind v4 oklch 让 html2canvas 报错。
* *已知边界*：对话图片块若跨域无 CORS，html2canvas 可能跳过（同 PDF 图占位）；超长对话 canvas 单边可能撞 ~32767px 上限（未分段）；offscreen 实际渲染待真实冒烟；若 html2canvas 在受控 HTML 仍出问题，备选是搬 Web Snapper 的逐屏截图引擎（见状态块跨插件复用决策）。详见 memory `m13-image-card.md`。

**M14 — Notion 原生块集成（V0.15）✅ 完成（待真实 Token 联调）**
* 用户配置 Internal Integration Token（BYOK）；原生块映射 paragraph/code/heading/table/equation；请求队列处理速率限制；高质量图文配置向导降低门槛。
* *判据*：配置 token 后对话以原生块写入 Notion，限速队列稳定，向导可引导完成配置。
* *实现*：`shared/notion/blocks.ts`（纯函数，可 vitest 测）`buildNotionBlocks/blockToNotion/richText`——块映射 paragraph/heading(h1-3，4-6→h3)/code(highlight 语言→Notion 枚举，别名归一、未知→plain text)/list(嵌套 children)/table(行补齐+表头标志)/quote/equation(传原始 LaTeX)/thinking(toggle)/image(作链接段落，避临时签名 URL 致整批失败)/html(剥标签)；内联 `richText`→Notion rich_text（注解 bold/italic/code+link+inline equation；**单 content ≤2000 字切片**）。`shared/notion/client.ts`（SW 跑）：`notionFetch`(Bearer+Notion-Version 2022-06-28+~3req/s 限速+429 Retry-After 重试)、`notionTest`(/users/me)、`notionSearch`(/search 列页面)、`parsePageId`(取末段 32-hex)、`exportToNotion`(createPage 带前 100 块 + 余量分批 PATCH append)。`manifest` 加 `host_permissions:['https://api.notion.com/*']`；`messages` 加 NOTION_TEST/NOTION_SEARCH/EXPORT_NOTION + 响应；`Settings.notion{token,parentPageId,parentTitle}`(深合并)；Options Notion 卡片(Token 密码框 + 测试连接 + 加载页面下拉/手动粘贴 URL→parsePageId) + Popup「导出到 Notion」(配好才显示)；10 语 i18n。详见 §四 与 memory `m14-notion.md`。
* *已知边界*：图片作链接非原生 image 块；深层嵌套(>2 级)/超 100 行表格可能撞 Notion 嵌套/批量限制；公式块要合法 KaTeX 语法否则 Notion 拒；真实 API 联调待用户用 Token 冒烟。

**M15 — Google Docs 一键上传（V0.16）✅ 完成（待用户配 OAuth 客户端联调）**
* 一键 OAuth 直传 + 自动转 Google 文档。（路线图原写「间接引导」，用户拍板升级为真·一键。）
* *判据*：点一下 → 对话变成用户 Drive 里的 Google 文档。
* *实现*：`shared/gdocs/client.ts`（SW）——`getAuthToken(interactive)`(chrome.identity，scope `drive.file` 最小权限)、`uploadDocxAsGoogleDoc(name, docxB64)`(multipart 上传 metadata `mimeType=application/vnd.google-apps.document` → Drive 上传即转原生 Google 文档；401 清缓存 token 重授权重试一次)、`isGoogleConfigured()`(读 manifest oauth2.client_id)。offscreen 加 `RENDER_DOCX_B64`(`Packer.toBase64String`，因 SW 拿不到离屏 blob URL → 传 base64)；SW `EXPORT_GDOCS`(ensureOffscreen→渲 docx base64→上传)；Popup「导出到 Google Docs」一键。`manifest`：`permissions` 加 `identity`、`host_permissions` 加 `googleapis.com`、`oauth2{client_id, scopes:['…/auth/drive.file']}`（`GOOGLE_OAUTH_CLIENT_ID` 占位待用户填）。10 语 i18n（`gdocs.{exportTo,uploading,uploaded}`）。详见 §四 与 memory `m15-gdocs.md`。
* *隐私*：扩展→用户自己的 Google Drive **直连**，不经我方服务器（同 Notion 性质，不破「零上传我方」承诺）；opt-in + 首次弹 Google 同意框。
* *已知边界*：需用户在 Google Cloud Console 建「Chrome 扩展」型 OAuth 客户端（绑扩展 ID）填 `manifest.ts` 的 client_id 才能用；生产上架要过 OAuth 品牌验证（`drive.file` 轻量，非受限范围 CASA 评估）；真实 OAuth 联调待用户配置后冒烟。

**→ 1.0 首次上架 Chrome Web Store**
* 全功能回归 + 500+ 轮压测复测 + 隐私零上传承诺写入官网/商店描述 + 商店素材；`package.json` version 升 1.0。

### 1.0 之后（本期不投入开发资源）

* **1.x**：导出为 CSV/Excel（P2）。
* **1.5**：跨平台对话合并导出（P1 杀手功能，需专门 UX 资源打磨跨页面操作引导）——基于已有 Adapter + ConversationModel 增量实现。
* **2.0**：导出内容智能摘要与结构化提炼（P2 杀手功能，BYOK 为主 + Chrome 内置 AI 降级）。

### 本阶段（迈向 1.0）严禁编写的代码

* 禁止跨平台合并队列逻辑（留 1.5）、AI 摘要/提炼逻辑（留 2.0）。
* 禁止任何把对话内容上传到自有服务器的代码——核心导出 100% 本地；仅 Notion API / Google Drive 等用户主动发起、本就联网的功能可联网。
* 严禁 `eval()` / `new Function()`（MV3 CSP 红线，见 §五）。