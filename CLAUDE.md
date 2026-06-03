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

> 本节聚焦**实战避坑指南**（开发时必读）。**产品功能优先级表（杀手/特色/基础功能）已移至 `DEV-HISTORY.md`**——P0/P1 均已实现，留作产品决策溯源。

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

* **❌❌ Gemini 生成图被 `<button>` 跳过逻辑整块丢掉（连占位都没有，V0.17.24）**：用户实测 Gemini 导出**完全没图**（不是退占位，是连图块都没抽出来）。**真实 HTML jsdom 验证**：Gemini 生成图在 `<single-image class="generated-image"><div…><button class="image-button"><img class="image" src="blob:https://gemini.google.com/…">`——图的 `<img>` **包在 `<button>` 里**（点击放大）。而 `dom-to-blocks.ts` 的 walker 为滤掉复制/工具按钮，**对所有 `<button>`/`role=button` 整块 `return` 跳过** → 按钮内的 `<img>` 永远到不了 `img` case → 图被丢、无占位。**修复**：跳过交互按钮前先 `pushContentImages(el)` 把其中**内容图片**救出来——只救 `http(s)`/`blob:`/`data:` 且非 `.svg`（图标）的 img；复制/工具按钮里多是 svg 图标，天然不命中。**且 Gemini 生成图 src 是 `blob:`** → `inline-images.ts collectImageBlocks` 放行 `blob:`（`new URL('blob:https://gemini…').origin`＝页面源 → 走 content script 读 `<img>` 像素，同源不污染 canvas）。**真实 HTML 验证抽出 8 张生成图 + 5 公式**（合成 DOM 回归见 `tests/image-in-button.test.ts`）。**教训**：①「导出无图且无占位」＝抽取层根本没产出 image 块（排查第一环：选择器/walker 有没有遍历到 `<img>`），与「有占位但取不到字节」是两类问题；②平台把内容图包在交互元素（button/链接做 lightbox）里很常见——walker 的「跳过按钮」黑名单必须对**内容图网开一面**，不能连图一起丢；③blob: 图只能在页面上下文读（canvas/同源 fetch），SW 取不到。

* **❌❌❌ Gemini 生成图只导出【1 张】—— messageKey 内容指纹碰撞致 8 回合塌成 1 条（V0.17.30，前两版误判）**：修好上面的抽取后，用户实测仍**只出 1 张图**（8 张里）。先后误判为「图没加载」（加了多轮沉淀 `shared.ts` SETTLE_ROUNDS×SETTLE_MS 逐轮重抽，仅真实可滚动页面执行、jsdom 跳过免拖垮测试）和「没扫到」（Gemini adapter 直接扫 `single-image img` 补抓），**都只让结果从 0→1**。**真实 HTML 决定性验证**：8 个图片生成回合的 `<model-response>` 【全部 `data-message-id`/`id` 缺失】，可见文本都是 sr-only 的「Gemini said」(len=11) → `messageKey` 内容指纹 `assistant:11:Gemini said` 【8 个完全相同】→ `extractConversation` 去重 Map（key→msg）把 8 条**全合并成 1 条**，只导出 1 张图。**修复**（`shared.ts messageKey`）：无稳定 ID 时，除内容指纹外再附【元素身份标记】——`WeakMap<Element,string>` 给每个元素一次性唯一序号（**不污染 DOM**；同元素每次同标记、不同元素必不同），拼进 key → 指纹相同的不同回合不再碰撞。选择性导出对齐不受影响（同元素 → 同 WeakMap 标记）。**教训**：①「N 个里只出 1 个」第一反应应是**去重 key 碰撞**（不是加载/抽取问题），排查顺序里「去重」这一环极易被跳过——本坑前两版都错判方向、白做两版；②内容指纹做去重 key 的前提是「内容能区分消息」，**纯媒体/低文本回合（图片生成、纯图）文本指纹必然碰撞**，必须用元素身份兜底唯一化；③`<img>` 的 alt（", AI generated"）也相同，连图片 alt 都救不了——只有元素身份可靠。**多轮沉淀仍保留**（懒加载大图 blob 异步就绪慢，去碰撞后逐轮把图补进各自回合，二者叠加才完整）。

* **✅ 内联 SVG 矢量图导出（V0.18.0）**：Claude 等只能输出矢量图形（正文里直接画的 `<svg>`，非真实位图）/ 代码渲染——这类内容现已支持导出。新增 `SvgBlock`（`conversation.ts`）。**抽取**（`dom-to-blocks.ts svgContentBlock`）：walker 原对所有 `<svg>` 整块跳过（滤图标），改为**内容 SVG 保留、图标跳过**（启发式：viewBox/尺寸 ≥48px 或形状元素 ≥4 个才算内容图）；清洗去 `script`/`foreignObject`/`on*` 事件处理器 + 补 `xmlns`，超 200KB 丢弃防膨胀；alt 取 `<title>`/aria-label。**KaTeX/MathJax 的 svg 在 `.katex` 内、由数学块路径先截获**，不会误命中。**各格式消费**：**PDF** 走 pdfmake 原生 `{svg, fit}` 节点【真矢量】嵌入（同公式的 svg-to-pdfkit，不重着色——内容图自带配色）；**Word** docx 无矢量 → offscreen `svgToPng`（`math-png.ts`，SVG→canvas 光栅化，复用公式 rasterize）预渲染成 PNG 经 `renderSvg` 注入内嵌（同图片/公式的「Map 注入同步查表」套路）；**MD/预览**保留 SVG 源（天然渲染）；**TXT/Notion** 文本占位。**坑**：①清洗事件处理器要含**根 `<svg>` 自身**——`querySelectorAll('*')` 不含根，漏剥根上的 `onload`（测试抓到）；②`svgToPng` 写显式像素尺寸前要**先剥原有 width/height**，否则重复属性致 `image/svg+xml` 严格 XML 解析失败 → 光栅化返回 null。**❌❌ iframe 里渲染的 AI 图（Gemini `svg-code-block` / Claude artifact）= 跨域沙箱，矢量路线读不到（V0.18.1 误判、V0.18.2 真机修正）**：Gemini 把生成的 SVG 渲进 `<svg-code-block>` 内的 `<iframe sandbox="allow-same-origin allow-scripts…">`。**❌ V0.18.1 据保存 HTML 误判为「同源可抽」**——「保存网页」把 iframe `src` 改写成**相对路径** `shim.html`（看着同源），且 sandbox 含 `allow-same-origin`，遂以为 content script 能读 `contentDocument`。**真机诊断推翻**：live 里 iframe `src` 实为 `https://<随机沙箱子域>…`（如 `3sqsuzj7…`）——**跨域**！`allow-same-origin` 只是「不强制 opaque origin」，src 是别的域时对父页面仍跨域 → `iframe.contentDocument` 为 `null`（`doc可读=false`）→ 读不到。**故 Gemini svg-code-block 与 Claude artifact 是同一类硬边界**：AI 渲染的图都在【跨域随机沙箱子域 iframe】里，DOM/矢量路线拿不到（SVG 源也在 iframe 内 / Angular JS 内存，主文档无副本）。`dom-to-blocks pushIframeSvg` 保留 best-effort 读同源 iframe（兜真同源的少数情形）、跨域静默跳过不抛。**教训**：①**保存的网页会改写 iframe src 成相对路径**，据此判同源/跨域**必错**——iframe 可读性只能**真机** `contentDocument` 验证，别信保存文件；②`allow-same-origin` ≠ 与父页面同源，仅「保留自身 origin（不 opaque）」，src 跨域则仍读不到；③外观都是「iframe 里的图」，但真同源才能矢量抽取，跨域沙箱是硬边界。**能矢量导的只有「回答正文直接内联的块级 `<svg>`」**（在主文档，`pushBlock` 的 svg 分支）；**iframe 渲染的（Gemini/Claude 的图）只能整屏截图=栅格**（opt-in 旁路，非本品矢量哲学，未做）。深色主题下「黑描边/透明底」SVG 可能不可见（best-effort 不重着色）。

* **❌ 代码块的「语言标签 div」会被抽成游离段落**：ChatGPT/Claude 把 `<pre>` 包在带语言标签（如 `<div>powershell</div>`）+ 复制按钮的容器里。若 walker 按容器逐子元素递归，语言标签会变成一个孤立段落「powershell」混进正文。正解（`dom-to-blocks.ts`）：**遇到「内含 `<pre>` 且 pre 之外文本很短(≤30 字)」的元素，整体当一个代码块**并 return，丢掉标签/按钮；高层容器因含正文 outside 文本长，不会误命中。语言仍从 `<code class="language-*">` 取。

* **❌ 空元素别兜底成 html 块**：walker 叶子兜底若用 `el.outerHTML.trim()` 判断，像 `<div class="overflow-hidden"></div>` 这种空容器会产出一个空 `html` 块。**改用 `el.textContent.trim()` 判断**——无文本即丢弃，纯媒体（img 等）已由上游 case 处理。

* **❌❌ 块公式判定「碰巧含有」就塌缩 → 吞掉整段正文（重大坑）**：walker 原先用 `el.querySelector(':scope > .katex-display')` 判断块公式——本意是把 `<p><span class=katex-display>…</span></p>` 这类纯包裹层识别成块公式。但 **Claude 的 `.standard-markdown` 正文容器把多个 `<span class="katex-display">` 与段落并列作直接子节点**（实测最后一条助手消息：3 段文字 + 4 个 katex-display + 2 段文字共 9 个直接子节点）。该容器 `:scope > .katex-display` 为真 → 整段正文被当成「一个公式块」，`mathLatexOf` 取子树第一个 annotation（`E=mc²`）后 `return`，**其余 5 段文字 + 3 个公式全部被丢弃**。现象：导出的 PDF/JSON「后面一段信息不全」，最后一条助手消息只剩第一个公式。**修复**（`dom-to-blocks.ts` `displayMathTarget`）：只在「元素本身是 `.katex-display`/`.math-block`」或「恰含**单个**块公式且公式之外文本极短(≤10)」时才塌缩；否则落到 default 递归，让每个 `katex-display` 子节点各自成块、段落各自保留。**教训**：凡「命中即 return 吞掉整个子树」的判定，必须像代码块启发式那样加「公式/代码之外文本很短」的护栏，绝不能因容器「碰巧含有」某结构就塌缩。**真实页面 HTML 跑 jsdom 复现验证**（多公式并列结构已固化进 `tests/fixtures.ts` 的 `CLAUDE_HTML` 作回归）。

* **❌ Claude「思考过程」剔除别靠折叠类名，要按 `.standard-markdown` 划界**：思考态是生成时的中间过程、最终结果页折叠不显示，应从导出中去掉。曾试「删除 class 含 `grid-rows-[0fr]` 的折叠思考块」——**只对折叠态有效**：实测某次捕获里思考块是**展开态**（`grid grid-rows-[auto_auto]` 的 `row-start-1`，`grid-rows-[0fr]` 出现 0 次）→ 思考摘要（如「识别教育请求并决定…」「评估了LaTeX渲染能力…」）原样泄漏进 msg-1/msg-5 正文。正解（`claude.ts` `contentOf`）：**助手只从 `.standard-markdown` 容器抽取**——实测每条回复真正正文恰在 1 个 `.standard-markdown` 内，思考块/工具块都在其外，按此划界天然排除、不依赖任何折叠类名。一条回复可能有多个 `.standard-markdown`（被工具块分段）→ 全取拼接（过滤嵌套）；找不到则退回整体抽取绝不丢内容。**教训**：折叠/展开是同一块的两种视觉态、类名不同，按「内容容器」划界比按「折叠类名」黑名单稳。
  * **M9 续：思考块「默认排除、可选抽回」是一体两面**：上面按 `.standard-markdown` 划界让答案默认干净排除思考；M9 的「导出思考过程」开关（`includeThinking`，默认关）则反向——`content/thinking.ts` `extractThinking` 用候选选择器 + 文案 toggle 兜底在 `.standard-markdown`**之外**把思考块单独抽回，置于答案前。关键是 `excludeSelector`（Claude `.standard-markdown`、ChatGPT/Gemini `.markdown`）确保抽思考时不把答案容器误纳入。思考块选择器 best-effort、只在推理模型出现，无真实 fixture → 合成 DOM 测通路 + 真实页面校准（同 M3 选择器策略）。

* **平台选择器随时会失效，必须验证而非假设**：Claude 助手容器类名从 `.font-claude-message`（我臆测）→ 实际是 `.font-claude-response`，臆测直接导致「只抓到用户消息、AI 回复全丢」。**新增/改平台适配器必须用真实页面 HTML 跑 jsdom 验证**（见下条），不能凭记忆写选择器。

* **DeepSeek（chat.deepseek.com）适配要点**：消息 `.ds-message`；助手正文 `.ds-assistant-message-main-content`（=.ds-markdown，KaTeX 带 `annotation` 原文 LaTeX，walker 直接吃）；用户文本在 `.fbb737a4`（哈希类、脆弱）。**角色判定靠「消息内是否含 `.ds-assistant-message-main-content`」而非哈希类**（DeepSeek 类名全哈希、改版即变，用户/助手的区分类 `d29f3d7d` 同样脆，故按内容容器判，同 Claude 的 `.standard-markdown` 思路）。用户为纯文本（DeepSeek 不渲染用户 Markdown）→ 按空行分段（同 ChatGPT）。**❌ 已知边界：DeepSeek 代码块语言取不到**——它把语言放在 `.md-code-block-banner`（banner）而非 `<code class="language-*">`，walker 的 `codeLang` 读不到 → 代码块无语言标签（内容完整、仅缺高亮语言）。banner 文本短（≤30）会被代码启发式当「pre 之外短文本」丢弃，不会变游离段落。要补语言需让 walker 特判 banner（耦合平台类名，暂不做）。

* **jsdom 跑真实页面 HTML 验证适配器**：适配器逻辑可脱离浏览器测——`new JSDOM(html)` 后把 `document/location/Node` 挂到 `globalThis`，直接 `await adapter.extract()`。**坑**：jsdom 急切解析 CSS、对页面里的 `calc()` 等报错 → 先正则剥掉 `<style>`/`<link>` 再喂给 jsdom（抽取不需要 CSS）。这套是 M4 fixture 测试的基础。**样例 HTML 含真实对话内容，禁止提交**（`.gitignore` 已挡 `/*.html`）。

* **❌ ChatGPT 虚拟滚动：一次性 querySelectorAll 只拿到可见窗口**：ChatGPT 卸载滚出视口的助手消息（实测整段对话的 DOM 里只剩 **1 条 assistant**，但 7 条 user 气泡全留——用户气泡轻、留着，助手长消息重、卸载）。**且页面 HTML 里没有内嵌完整对话 JSON**（无 `mapping`/`author`/`parts`，靠 API 加载）。故抽取必须【异步逐屏滚动挂载 + 边滚边采集去重】（`shared.ts` `extractConversation`），复用旧项目「逐屏同步采集」思想。**坑中坑**：用户气泡常驻挂载、助手随滚动才挂载 → 按「首次采集顺序」组装会变成「所有 user 在前、assistant 在后」，**必须按文档 Y 坐标（`rect.top + scrollTop`）排序**还原对话顺序。去重 key 优先 `data-message-id`，缺失退化为「角色+长度+文本前缀」内容指纹。**此滚动逻辑 jsdom/静态 HTML 测不了（无布局、scrollHeight=0，退化为一遍采集），只能真实页面验证。**

* **❌❌ ChatGPT 生成图（DALL·E）回合【没有 `data-message-author-role` 节点】→ 消息选择器整段漏掉（重大坑，连续踩两次）**：ChatGPT 的图片生成结果是**纯图回合**——`<section data-testid="conversation-turn-N" data-turn="assistant">` 里**只有独立 `<div id="image-…" class="…group/imagegen-image">`（含 `<img alt="Generated image:…">`），没有 `[data-message-author-role]` 节点、没有 `.markdown`**（实测 12 个生成图回合全部 `有role节点:false`）。`MESSAGE_SELECTOR='[data-message-author-role]'` 压根不匹配这些回合 → 从没遍历到 → PDF 无图无占位。**❌ 第一版只在 `contentOf` 里补抓是错的**：`contentOf(node)` 仅对「被选中的消息节点」调用，纯图回合根本没被选中、补抓代码永不执行（用户连续两次实测无效）。**正解**（`chatgpt.ts`）：选择器扩为 `'[data-message-author-role], [id^="image-"]'`——把 imagegen 容器也作为「消息」选中；`roleOf` 对 `[id^="image-"]` 归 assistant；`contentOf` 对其取 `<img>` 成 image 块；`messageKey` 天然用容器 `id`（`image-<uuid>` 唯一，不撞内容指纹）；`extract` 末尾过滤空内容消息（防 `[id^="image-"]` 误命中无图 UI）。**教训**：①「图片没出来」排查顺序＝**选择器选没选中 → contentOf 抽没抽到 → 字节取没取到 → 渲染**，本坑在第一环（选择器），改 contentOf 全程白费；②平台可能把某类内容（图/工具结果）放在**独立于消息 role 节点**的回合里，选择器不能只认 role 节点。
  * **续：ChatGPT 生成图 URL 是【与页面同源的 backend-api】**（`https://chatgpt.com/backend-api/estuary/content?id=…&sig=…`），非 oaiusercontent CDN → SW 取字节须 `host_permissions` 含 `https://chatgpt.com/*`（及各平台页面源，本就在 content_scripts 注入范围）+ fetch `credentials:'include'`（签名图常需登录态 cookie）。故 manifest 图片白名单 = 各平台**页面源** + 跨域**图床 CDN** 两类。已知边界：用户上传图（user 回合）暂未补抓；仅 ChatGPT 适配此 imagegen 结构。

* **❌ 代码块 `textContent` 丢换行 → 多行代码/ASCII 框线表拼成一行（CodeMirror 结构）**：ChatGPT 现用 **CodeMirror** 渲染代码块（`<pre>` 内 `cm-editor`/`id=code-block-viewer`），实测 `<code>` 里是 **`<span>行内容</span><br>`** 逐行（换行是 `<br>` 元素），有的编辑器则用 **`<div class="cm-line">`** 按行成块——两种结构下 **`<br>`/块边界都不贡献 `\n`**，`emitCode` 原先用 `(code??pre).textContent` → 所有行黏成一长串，PDF 再按页宽自动折行 → 框线表彻底乱（用户实测「┌──┐│ Matches │…」挤一行）。**根因**：`textContent` 只拼文本节点，不补块级/`<br>` 换行。**修复**（`dom-to-blocks.ts` `codeTextOf`）：遍历 code/pre，`<br>→\n`、块级行容器（`div`/`p`/`.cm-line`）结尾补 `\n`，无这些结构时退化为纯 `textContent`（传统单文本节点 `<pre>` 不受影响、不重复加换行）。**真实 ChatGPT 文件经 jsdom 验证 + 合成 `<span><br>`/`.cm-line` 回归**（`tests/code-newline.test.ts`）。**另**：代码块里的 emoji（如框线表里的国旗 🇦🇷）同样缺字形 → `codeToContent` 的高亮 run 也过 `degradeEmoji`（不调 `degradeScripts`）。**等宽对齐见下条（V0.17.9 已做）**。**教训**：凡从 DOM 取「需保留换行的纯文本」（代码/pre），别直接 `textContent`——先确认平台是否用 `<br>`/行 `<div>` 渲染，按结构补换行。

* **✅ PDF 代码块等宽字体（框线表/缩进/ASCII 美术字对齐，V0.17.9→.10；原 M5「代码暂无等宽字体」边界已解）**：换行修好后，代码块若用比例字体框线仍逐列对不齐。**方案**：按需下载 **DejaVu Sans Mono**（333KB TTF，jsDelivr 的 `dejavu-fonts-ttf`），注册为 pdfmake 字体 `Mono`。**❌ 选字体的坑**：初版用 JetBrains Mono（112KB），它有框线但**缺四分圆弧 `◜◝◟◞`(U+25DC–25DF) 等几何符** → AI 美术字（如圆角按钮 `◜███◝`）缺字消失（用户实测）；改用 **DejaVu Sans Mono**——符号覆盖极广（框线单/双线、块 `█▀▄`、阴影 `░▒▓`、圆角 `╭╮╰╯`、四分弧 `◜◝◟◞`、`●○`、`✓✔⚠★→√` 等，fontkit 实测全有），等宽，Bitstream Vera/Arev 自由许可可分发。`offscreen` 仅 `conversationHasCode` 为真才 `ensureMonoFont`，且 **best-effort**——下载失败（离线无缓存）只 `console.warn`、`monoFont=false`，代码回退比例字体、**不中断导出**（区别于 CJK 字体的必需/抛错，不破「拉丁离线」承诺：首次联网后缓存）。`doc-definition.codeToContent`：`currentMono && !hasCJK(code) ? 'Mono' : currentFont`——**含 CJK 的代码块仍用 NotoSansSC**（DejaVu 无中文字形，否则中文方框），纯 ASCII 才切等宽。代码 run 的 `degradeEmoji` 按所选 `codeFont` 降级（`GLYPH_SAFE.Mono` fontkit 实测：`✓⚠★→√•×»` 全有）。**教训**：等宽字体不止要「框线字形」，AI 还会用大量几何/块/弧符号画图——选**符号覆盖最广**的 DejaVu 而非主打编程的窄字体。**已知边界**：含中文的代码块不切等宽（仍比例）；astral emoji（国旗等）仍被剔除（双宽本就对不齐）；DejaVu 仍非全 Unicode 覆盖，极冷僻符号可能仍缺。


## 本项目实战避坑（矢量 PDF / pdfmake / offscreen）

* **PDF 渲染必须在 Offscreen Document，不能在 SW**：SW 无 DOM、且**无 `URL.createObjectURL`**（大 PDF 走 data URL 会撞下载体积上限）；公式渲染、Blob 下载都需要 offscreen。流程：Popup→SW(`ensureOffscreen`+`doExportPdf`)→offscreen(`RENDER_PDF`)→`getBlob`→blob URL→SW `chrome.downloads`。权限 `offscreen`。offscreen html 须在 `vite.config` 的 `rollupOptions.input` 显式登记（@crxjs 不自动发现）。

* **pdfmake 锁 0.2.23 + 深路径要 alias**：0.3.x 无预构建浏览器包（要 bundle 源码 + node polyfill，痛）；0.2.x 有自包含 UMD `build/pdfmake.js`。但其 `browser` 字段是字符串，vite 解析 `pdfmake/build/pdfmake.js` 深路径会失败 → `resolve.alias` 锚到绝对路径绕过。

* **❌ pdfmake getBlob 是回调式**：运行时 UMD 的 `getBlob(cb)` 与 `@types` 的 `Promise` 签名不符；用 Promise 形式报 `getBlob is an async method and needs a callback argument`。以运行时为准（回调 + 类型 cast）。

* **❌❌ pdfkit ToUnicode 计数 bug → CJK PDF 复制/搜索全乱码（重大坑）**：`@foliojs-fork/pdfkit` 的 `toUnicodeCmap` 把字形按 256 分块成多段 `bfrange`，却**硬编码声明 `1 beginbfrange`**。宽容解析器（poppler）读全部，**严格查看器（Chrome/Adobe）拒绝整张 CMap → 全文（含英文）复制乱码、搜索失效**。现象：≤256 字形 PDF 正常、更大的全乱码；中文显示正常但复制乱码。**修复**：`1` → `${ranges.length}`，patch-package 打补丁到 `pdfmake/build/pdfmake.js`（offscreen 用的包）+ 源码 `@foliojs-fork/pdfkit`，`postinstall: patch-package` 在 CI 重打。**教训**：「显示正常」≠「文本层正常」；CJK PDF 必须验证复制/搜索，且 **poppler/pdftotext 太宽容、不能作为 Chrome/Adobe 兼容性的判据**（poppler 会用字体 cmap 兜底，掩盖坏 CMap）。

* **按需 CJK 字体（方案 A）**：检测对话含 CJK 才下载 Noto Sans SC（offscreen `fetch`，jsDelivr/expo-google-fonts 真 TTF，带 CORS）→ CacheStorage 缓存 → 之后离线。纯拉丁对话永不下载。Noto Sans SC 含 Latin+CJK → 含 CJK 时整篇用它一套字体（pdfmake 不支持字体内回退）。MV3 CSP 禁远程 script，但 `fetch` 字体数据可以。

* **MathJax 打包需 define `PACKAGE_VERSION`**：`mathjax-full/js/` 引用构建期常量 `PACKAGE_VERSION`，缺失会 require 不存在的文件 → vite `define: { PACKAGE_VERSION: '"3.x"' }`。用 `liteAdaptor`（无 DOM）`texToSvg`。SVG 用 `ex` 单位 + viewBox → 剥 `ex` 的 width/height/style、按 viewBox 宽算 pt 传给 pdfmake。**inline `$..$` 公式 pdfmake 无法行内嵌 SVG → 仍是文本**。

* **❌❌ 行内公式转 Unicode 上下标 → CJK 字体缺字形显示成方框（重大坑）**：行内 `$..$` 公式 pdfmake 无法嵌 SVG → 走 `latexToUnicode` 转 Unicode 近似（`10^8`→`10⁸`、`m_1`→`m₁`）。但 **pdfmake 不做字体内回退**，整篇用 NotoSansSC 时，该字体**几乎不含「上标/下标」Unicode 区块**（U+2070–209F）：实测**上标仅 `¹²³⁴` 有字形，`⁰⁵⁶⁷⁸⁹⁺⁻ⁿⁱ` 全缺；下标块完全没有**（用户实测 CJK PDF 里 `10⁸`/`10⁻¹¹`/`m₁m₂` 全是方框）。连 Roboto 也缺字母下标 `ₐₑₒₓₜₙ`。**修复**（`latex-unicode.ts`）：按字体真实字形覆盖（fonttools 实测，记在 `FONT_SUP_SAFE`/`FONT_SUB_SAFE`）过滤 SUP/SUB 映射表——字体有的码位保留漂亮 Unicode，缺的落到既有 ASCII 降级路径（`^x`/`_x`/`^(body)`，永远可读）。`buildDocDefinition` 用模块级 `currentFont`（同 `currentMath` 套路）把当前字体名传给两处 `latexToUnicode`；TXT 不传 `font` → 保留全 Unicode（系统字体覆盖足够）。**块级公式走 MathJax→SVG 是矢量、不吃字体字形，不受影响**（除非 MathJax 加载失败回退文本，那条路径也已 font-aware）。**教训**：和重音坑（0.6.4/0.6.5「math accents → bare letter」）同源——CJK 字体的扩展拉丁/上下标/组合符覆盖都很差，凡要在 PDF 文本层输出非 ASCII 数学字符，必须先验证目标字体有该字形，否则降级。**新增打包字体时须用 fonttools 复测覆盖并更新安全集**。
  * **❌ 续坑：对话原文里【字面书写的 Unicode 上下标】也会方框（latexToUnicode 管不到）**：上面只修了 `$..$` LaTeX 路径，但 ChatGPT/Claude 常在 prose 里**直接写 Unicode 下标**（实测 `m₁, m₂：物体质量`，原文 HTML 就是字面 U+2081/2082，非 KaTeX）→ 不经 `latexToUnicode` → CJK PDF 里仍是方框。**补丁**：`degradeScripts(text, font)`（latex-unicode.ts，是 SUP/SUB 的反查降级），在 `doc-definition` 的 `inline()` 里对所有非公式文本 run 调用（段落/标题/列表/表格/引用都经 `inline()`）。按字体把缺字形的字面上下标 → `^x`/`_x`（连续同类并组 `x₁₂`→`x_(12)`），字体支持的（NotoSansSC 的 `²³`）保留。**教训**：font glyph 降级不能只在 LaTeX 转换点做，凡「对话原文文本 → PDF 文本层」的每条出口都要过一遍 font-safe 降级。

* **❌ emoji（✅🚀💡…）在 PDF 文本层缺字形（同源第三类坑，`degradeEmoji`）**：内嵌的 Roboto / NotoSansSC 是**文本字体、不含 emoji 字形**，pdfkit 也**不渲染彩色 emoji 字体**（COLR/CPAL/SBIX）→ 对话里的 `✅ 分享裂变` 在 PDF 里 ✅ 变方框/缺字（用户实测）。**彩色做不到**（pdfkit 限制，✅ 只能降级成单色，不是绿色）。**修复**：`shared/emoji.ts degradeEmoji(text, font)`，与 `degradeScripts` 同源（按字体安全集降级），在 `doc-definition` 的 `pdfSafe()` 里串联调用（`degradeScripts(degradeEmoji(...))`），覆盖 inline/标题/图片占位/TOC 摘要/html 所有原文出口。**字形覆盖经 `@foliojs-fork/fontkit` 实测**（关键：NotoSansSC **有**普通对号 `✓`U+2713 但**没有** `✅`U+2705；Roboto 连 `✓` 都没有，只有 `√•×»`）→ 映射 `✅→✓`(Noto)/`→√`(Roboto)、`❌→×`、`→`Roboto 降 `»`，其余 astral 平面 emoji（🚀💡，U+1F000–1FAFF）**直接剔除并吞掉紧邻孤立空格**（不无脑 trim，保留 run 间分隔空格）。**docx/TXT/MD 不调**（Word 本机 emoji 回退、系统字体渲染，`font` 省略即原样返回）。**教训**：①「显示正常」的前提是字体真有该字形——CJK 字体、拉丁字体对 emoji/符号覆盖都极差，凡非 ASCII 符号进 PDF 文本层都要 fontkit 实测后按字体降级；②彩色 emoji 在矢量文本 PDF 里根本做不到，别承诺。**新增打包字体须用 fontkit 复测 `GLYPH_SAFE` 安全集。**

* **doc-definition 保持纯函数**：MathJax（重、有状态）经 `opts.renderMath` 回调注入（offscreen 提供），不被 doc-definition 静态 import → vitest 不拉 MathJax。同理高亮/字体逻辑分层。

* **❌ 深色主题块公式黑底黑字几乎不可见（SVG currentColor）→ 注入主题色**：MathJax SVG 默认黑色填充（`fill="currentColor"`，而 **svg-to-pdfkit 不解析 currentColor、默认黑**）→ 浅色主题正常、**深色主题（深底）上公式几乎看不见**（用户实测）。**修复**（`doc-definition` `colorizeSvg`）：把 SVG 的 `currentColor` 替换为 `pal.text` + 给根 `<svg>` 加 `fill="<pal.text>"`（子 path 无显式 fill 时继承），公式跟随正文色（浅色≈黑、深色≈浅）。**教训**：往 PDF 嵌的 SVG 不会自动跟随主题，凡有主题色的 SVG（公式等）都要显式注入 fill，别依赖 currentColor。

* **✅ 图片真正嵌入 PDF（原 M5/M6「图片以链接占位」边界已解）**：❌ **第一版把图片 fetch 放 content script 是错的**——AI 平台对话图多在跨域 CDN（如 `*.oaiusercontent.com`）且不返回 CORS 头，**MV3 里 content script 的 fetch 按页面 origin 受 CORS 限制、取不到**（用户实测 PDF 无图）。**正解**：图片字节在 **Service Worker** 取——**只有扩展上下文（SW）的 fetch 能靠 `host_permissions` 绕过 CORS**（同 Notion/Gdocs）。`background/inline-images.ts inlineImages(conv)` 在 `EXPORT` 处理开头，对 http(s) 图片 `fetch`→`arrayBuffer`→base64 data URL **就地写回 `block.src`**（SW 无 `FileReader`，用分块 `btoa`）。**manifest `host_permissions` 加图片 CDN 白名单**（oaiusercontent/googleusercontent/cloudinary/byteimg/aliyuncs/anthropic/x.ai/deepseek/moonshot/mistral…）——**仅白名单内的图床能取到**，未列入的退回链接占位（按需扩充）。**❌ 单图/总量上限设太小（首版 2MB/12MB）→ 图多时「少数成功、多数退占位」**（用户实测：生成图常 1536px 数 MB，几张就吃光预算、`>2MB` 直接跳过）。**正解：SW 里降采样重压**——`OffscreenCanvas`+`createImageBitmap`（SW 可用，同 WebSnapper）把长边 >1280px 的图缩到 1280、JPEG q0.82（透明铺白），每张几百 KB → 几十张全嵌且 PDF 不臃肿；上限放宽到 40 张/原图 ≤20MB/降后总 ≤24MB，单图 `fetch` 加 15s 超时（防个别图挂死拖垮导出）。所有导出格式经 `EXPORT` 统一内联（Popup/选择/预览导出都走 SW）。下游：**PDF** `data:image/*` → `{image, fit:[contentWidth,600]}` 等比嵌入；**MD/JSON/预览**天然支持 data URL；**docx** 真内嵌（V0.17.19，见下条）。**教训**：①跨域无 CORS 头的资源字节，**SW + host_permissions 才能取**，content script 不行（MV3 把 content fetch 当页面 origin）；②WebSnapper（PageCatcher）能出图是因为走**整页 `captureVisibleTab` 截屏**（图片是像素、CORS 无关）——那是栅格路线；本品矢量路线必须拿字节，故依赖 host 白名单。**已知边界**：无 CORS 头的私有/签名图且未白名单 → 取不到（退链接）；预览页用原 URL 显示（显示不受 CORS 限，导出才需字节）。

* **❌ `credentials:'include'` 撞公共图床 CORS → AI 引用的第三方图（flagcdn 等）全退链接占位（V0.17.20 修）**：用户实测「Word 里图变可点击链接、文档内看不见图」——根因是这些图（如 ChatGPT 生成 HTML 引用的 `https://flagcdn.com/...` 国旗）**不在 host_permissions 白名单**，SW fetch 走普通 CORS：公共图床返回 `Access-Control-Allow-Origin: *`，而 **`*` + 带凭据（`credentials:'include'`）是 CORS 违例** → fetch 抛错 → `inlineImages` 退回原 http URL → docx 走 `ExternalHyperlink` 占位（data URL 才内嵌）。**修复**（`inline-images.ts` 两段式凭据）：先 `credentials:'include'`（白名单内签名图/同源 backend-api 需 cookie），**失败再 `credentials:'omit'` 重试**——公共 CORS 友好图床用 omit 即可取到，且**无需白名单**（CORS 头放行，SW 普通 fetch 就能读）→ 对 AI 引用的任意公共图床通用，免去逐域白名单。仍无 CORS 头的私有签名图（未白名单）才退占位。**教训**：①「图变成可点击链接、文档无图」= 该图 src 仍是 http、没被内联成 data URL（不是渲染层 bug，是上游取字节失败）；②SW 跨域 fetch 对 **CORS 友好的公共图床用 `omit` 免白名单即可**，对**无 CORS 的私有图才需 host_permissions + `include`**——两段式覆盖两类。

* **✅ 图床改为按需申请的 `optional_host_permissions`（V0.19.0，隐私/审核优化）**：图床白名单随支持平台增长（每个能生图的模型一组图床，后续还要加国内 5 个）→ 全塞 `host_permissions` 会让**安装时**权限列表越来越长、商店观感重。改为：**安装时只要平台页面源 + Notion/Drive API**（15 个，content script 与联网功能必需）；**跨域图床 CDN（13 个）挪到 `optional_host_permissions`**，导出带图对话前**按当前平台只申请该平台的图床**（提示短、精准，授权一次记住）。映射 `shared/image-hosts.ts`（`IMAGE_HOSTS` 平台→host、`ALL_IMAGE_HOSTS` 并集给 manifest）；运行时 `shared/permissions.ts ensureImageHostAccess(platform)`（`chrome.permissions.contains/request`，**仅扩展页面可调**）。**接入点**：popup 的 `exportAll`/`previewAll`/`exportGoogleDocs`/`startSelection` + preview 导出，均在**长抽取之前、用户手势内**调用（`request` 需 transient activation ~5s，先于 `extractActive` 滚动）。拒绝/失败 → 导出继续，跨域图退占位（SW fetch 被 CORS 拦，graceful）。**Notion/Obsidian 导出不申请**（图转文本占位 / popup 内序列化，不经 SW 取图）。**教训**：①`chrome.permissions` 只在扩展页面（popup/options/preview）可用，**content script 调不了**——选择性导出从 content script 触发，故在 popup 的「选择导出」入口预申请；②`permissions.request` 须在用户手势内、长 await 之前调（平台从 `tab.url`/`conversation.platform` 直接得，不必先抽取）。

* **❌❌ ChatGPT 同源签名图：SW fetch 被 Cloudflare 挂死 / `fetch` 被 `Sec-Fetch-Dest` 拒 → 必须【读页面已加载的 `<img>` 像素】（V0.17.21+.23，连环坑）**：用户实测 ChatGPT 生成图/上传图导出后**全退链接占位**。排查链：①SW fetch 这些 `chatgpt.com/backend-api/estuary/content?sig=…`【同源签名图】，`credentials:'include'` **超时挂死（AbortError，逐张 15s）**、`omit` **403**——SW 请求缺 `Referer`/`sec-fetch-site` 等浏览器头，被平台 Cloudflare 挡。②改【委托 content script 在页面上下文取】（同源 + cookie + Referer、免 CORS）——但 content script 用 **`fetch()` 仍只成 1/17**：`fetch` 的 `Sec-Fetch-Dest: empty` ≠ `<img>` 的 `image`，服务器对非图请求 **403**（且签名可能单次）；页面能**显示**（`<img>` 加载）但 `fetch` 取不到。③**正解**：这些 `<img>` **已在页面解码显示** → content script 直接把元素**绘到 canvas 读像素**（`imageElementToDataUrl`，`shared/image-fetch.ts`）——【同源图不污染 canvas】，绕开整个 fetch 被拒问题；跨域无 CORS 图绘 canvas 污染（SecurityError）→ 退回 fetch。**架构**（`inline-images.ts` 混合取字节，按图 URL 是否与页面同源分流）：**同源图** → 委托 content script（先读 `<img>` 像素、找不到元素才同源 fetch）；**跨域 CDN 图**（oaiusercontent/flagcdn）→ SW fetch（host_permissions + 两段式凭据，content fetch 受页面 CORS 限取不到）。SW 经 `resolvePlatformTab(sender)` 拿平台 tabId（content 发起=sender.tab；popup=查活动页；预览页=全局找平台页）委托。**教训**：①「图退链接占位」≠ 渲染层 bug，是上游 src 仍是 http、字节没取到——排查顺序＝选择器→contentOf→**取字节**（本坑卡这环）→渲染；②**同源签名图别用 `fetch` 重新拉**（Sec-Fetch-Dest/单次签名/Cloudflare 三重坑）——页面已加载的 `<img>` 直接 canvas 读像素最稳，同源不污染；③SW fetch 跨域无 CORS 的同源平台图会被挂死，**这类必须落到页面上下文**；④content script 的日志在**页面控制台**不在 SW——排查委托类问题要两边都看。**已知边界**：ChatGPT 虚拟滚动卸载滚出视口的 `<img>` → 导出时若已卸载，`findLoadedImg` 找不到 → 退回 fetch（可能仍失败）；导出前滚一遍让图都挂载更稳。彻底解需在抽取滚动时就读像素（改动大，留后）。

* **✅ ChatGPT 用户上传图抽取（V0.17.22）**：user 回合走「纯文本」分支只取 `.whitespace-pre-wrap`，**漏掉节点内 `<img>`（上传图缩略图，在文本之外的附件容器）**。`chatgpt.ts attachmentImages(node)` 扫 user 节点内 `<img>` 抽成 image 块置于文本前，过滤极小图标/头像（自然尺寸 <40px，jsdom 无布局尺寸=0 不误杀）+ 同 src 去重 + 仅收 `http(s)`/`blob`。**无真实 fixture，按通用启发式（不绑脆弱类名）**——合成 DOM 测通路、真机校准。其 src 多是同源 `backend-api/files` → 走上面的 `<img>` 像素读取路径内联。**已知边界**：`background-image` 形式的上传图未抓；仅 ChatGPT 适配（其它平台上传图结构未验证）。

* **✅ docx 图片真正内嵌（V0.17.19，原「docx 退文本占位」边界已解）**：套路同**块公式 PNG**——`buildDocx` 保持纯函数（vitest 可测、无 DOM），offscreen 端 `buildImageMap(conv)` **预解析所有 data URL 图 → `Map<src, DocxImage{data,width,height,type}>`**，再把同步查表 `renderImage(src)` 连同 `renderMath` 一并经 `Renderers` 注入 builder；`case 'image'` 命中即出 `ImageRun({type,data,transformation})` 居中嵌入 + alt 作灰字 caption，查表 null（不支持类型/未注入）则退原文本占位。解析模块 `shared/docx/image-data.ts`（**offscreen 专用**，动态 import，依赖 `Image`/canvas）：`Image` 量自然尺寸→按 `MAX_W=600px` 等比缩得显示像素；**docx ImageRun 仅支持 jpg/png/gif/bmp** → 这些类型 + base64 **直接复用原字节**（保 JPEG 紧凑、不无谓 png 重编码膨胀），**webp/未知类型用 canvas 重编码 PNG**（offscreen 有 canvas，浏览器能解码即可嵌）。`renderDocx` + `renderDocxB64`(Google Docs 上传) 都走 `buildMathMap`+`buildImageMap`（`EXPORT_GDOCS` 也补了 `inlineImages`）。**教训**：①docx `ImageRun` 要在构建时**同步**拿到字节+尺寸，而解码/量尺寸是异步 → 同公式 PNG 一样「offscreen 预解析成 Map、注入同步查表函数」，别想在纯函数 builder 里 `await`；②内嵌图选「复用原字节 vs canvas 重编码」按类型分流——直接支持的复用（省体积），不支持的才重编码。**已知边界**：阿语等无关；用户上传图已可抽取内嵌（V0.17.22，见上条）。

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

* **❌ manifest 的 `name`/`description` 本地化是另一套机制（Chrome 原生 i18n），不能用 vue-i18n**：`chrome://extensions` 与商店里显示的扩展描述由 Chrome 据**浏览器 UI 语言**渲染，跟我们扩展内的 `Settings.locale` 无关。要本地化必须用 Chrome 原生 i18n：①`public/_locales/<lang>/messages.json`（键 `extDescription` 等）②manifest 字段写 `__MSG_extDescription__` 占位符 ③manifest 加 `default_locale`（找不到对应 locale 时回退）。`_locales` 放 `public/` 下由 Vite 拷到 dist 根（@crxjs 不处理它）。**坑点**：①locale 文件夹名要用 Chrome 支持的码——`zh_CN`/`pt_BR` 而非裸 `zh`/`pt`，浏览器 `zh-CN` 会找 `zh_CN`→`zh`→default；②`description` 有 **132 字符**硬上限（产品名保留拉丁原文，连接词如「& more」可删以收紧多语言译文）；③`name` 是品牌名，保持字面 `AI Chat Snapper` 不本地化（`extName` 键留作未来需要）。**教训**：扩展有两套 i18n——UI 文案走 vue-i18n（运行时、跟随用户设置），manifest 元信息走 Chrome 原生 `_locales`（加载期、跟随浏览器语言），别想用一套覆盖两者。改描述文案改 `public/_locales/*/messages.json`，英文原文同时记在 `package.json.description` 供参考。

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

## 本项目实战避坑（图片/长图分享 / M13）

* **❌ 长对话导出 PNG：`canvas.toBlob` 返回 null（canvas 超浏览器单边上限）→ 切多张**：分享卡片走 `buildCardHtml → html2canvas → toBlob`。长对话卡片很高，`scale:2` 后 **canvas 高度超过 Chrome 单边 ~32767px 上限** → canvas 无效 → `toBlob` 收到 **null**（非跨域污染——那抛 SecurityError）。**❌ 第一版「按高度压 scale」是错的**：`scale=min(2,MAX/cardHeight)` 会把**宽度也压没**（720×0.14≈102px，全糊，用户实测「30000 高但宽 102 看不清」）——scale 是等比的，压高度=压宽度。**正解**（`offscreen/main.ts renderImage`）：**固定 2x 清晰 + 正常宽度，把过高卡片按纵向条带切成多张 PNG**——html2canvas 用 `{y, height, windowHeight}` 裁切各段（每张 canvas = `width×slice×2` ≤ `MAX_DIM=30000`，`sliceCss=MAX_DIM/2=15000`），单张 `base.png`、多张 `base-1.png/base-2.png…`（SW `doExportImage` 逐个 `chrome.downloads`）。超 `MAX_SLICES=10` 张则截断并经 `truncated` 标志提示「对话过长，余下请用 PDF/Word」。**消息契约**：`IMAGE_RENDERED.url`→`urls: string[]` + `truncated?`。**教训**：canvas 出图遇尺寸上限要么切片、要么提示换格式，**绝不能靠压 scale**（等比缩放牺牲清晰度，用户拿到糊图比报错更糟）。**已知边界**：超 10 片截断（长图本不适合超长对话）；图片块跨域无 CORS 仍可能跳过。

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

> **当前状态（2026-06-02，V0.17.3）**：🎉 **所有 P0 + P1 功能（M0–M15）均已完成**。
> **10 平台**：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral / 通义千问（国内外主流通吃）。
> **导出格式**：Markdown / TXT / JSON / 矢量 PDF / 高保真 Word / 图片长图卡片。
> **集成目标**：Notion 原生块 / Google Docs 一键 OAuth / Obsidian 本地 URI / 用户反馈（共享官网表单）。
> **导出层与平台解耦红线**：每次新增平台/格式均验证「导出层零改动」成立。
> 📜 **完整进度叙事 + M0–M15 各里程碑实现要点/已知边界 → 见 `DEV-HISTORY.md`**；更细的逐里程碑记录见 `memory/m*.md` 与 `memory/*-adapter.md`。**历史进度不再内联本文件**，CLAUDE.md 只保留定位/技术栈/架构/避坑/决策/速查表。

> **剩余到 1.0**：① PDF 阿语整形（M12 续，懒加载模块，可选）；② **1.0 收尾**——全功能回归 + 500+ 轮压测复测 + 隐私零上传承诺写入官网/商店描述 + 商店素材 + version 升 1.0。1.0 之后：CSV/Excel(1.x)、跨平台合并导出(1.5)、AI 摘要(2.0)。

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

> 下表为里程碑状态速查；**实现要点 / 判据 / 已知边界见 `DEV-HISTORY.md` 与对应 `memory/` 记录**。状态：✅ 完成（多数待真实页面冒烟）｜🟡 部分完成。

| 里程碑 | 版本 | 内容 | 状态 | memory |
|---|---|---|---|---|
| M0 | V0.1 | 脚手架 + 三层骨架（content/SW/popup + 类型化消息） | ✅ | `m0-scaffold.md` |
| M1 | V0.2 | ConversationModel + ChatGPT Adapter + JSON 导出 | ✅ | `m1-conversation-model.md` |
| M2 | V0.3 | 格式保真引擎 + Markdown + TXT | ✅ | `m2-markdown-txt.md` |
| M3 | V0.4 | Claude + Gemini Adapter（导出层零改动验证） | ✅ | `m3-claude-gemini-adapters.md` |
| M4 | V0.5 | Adapter 监控 + 解析失败上报（jsdom 回归 + 匿名诊断） | ✅ | `m4-testing-diagnostics.md` |
| M5 | V0.6 | 🏆 矢量 PDF 本地导出 + 离线/隐私地基（压测达标 ~0.6s） | ✅ | `m5-vector-pdf.md` |
| M6 | V0.7 | 高保真 Word (.docx) 导出 | ✅ | `m6-docx.md` |
| M7 | V0.8 | 选择性导出（Shadow DOM checkbox + Shift + 重注入） | ✅ | `m7-selective-export.md` |
| M8 | V0.9 | 自定义文件名 + 设置页 + Popup 完善 | ✅ | `m8-settings.md` |
| M9 | V0.10 | 导出思考过程 / 推理步骤（默认关） | ✅ | `m9-thinking.md` |
| M10 | V0.11 | PDF 高度自定义（字体/边距/页大小/深浅色/TOC/时间戳） | ✅ | `m10-pdf-custom.md` |
| M11 | V0.12 | 轻量导出预览 + 关键字段编辑 | ✅ | `m11-preview.md` |
| M12 | V0.13 | 界面多语言（10 语）+ RTL；Word 阿语完成 | 🟡 PDF 阿语整形待续 | `m12-i18n.md` |
| M13 | V0.14 | 图片 / 长图分享卡片（渲自有干净 HTML） | ✅ | `m13-image-card.md` |
| M14 | V0.15 | Notion 原生块集成（BYOK，首个联网功能） | ✅ 真实 Token 联调过 | `m14-notion.md` |
| M15 | V0.16 | Google Docs 一键 OAuth 直传 | ✅ 待用户配 client_id | `m15-gdocs.md` |
| — | V0.16.1 | 阿语 + PDF 友好拦截 | ✅ | （见 `m12-i18n.md`） |
| — | V0.16.2–.8 | 新增 6 平台：DeepSeek/Grok/Perplexity/豆包/Kimi/Mistral/通义 | ✅ | `*-adapter.md` |
| — | V0.17 | Obsidian 导出（本地 URI，零联网/OAuth） | ✅ 待真机冒烟 | `obsidian-integration.md` |
| — | V0.17.1 | 用户反馈（共享官网表单，零数据传输我方） | ✅ 待官网页 | `feedback-feature.md` |

**已知硬伤（导出层无法解决，记录备查）**：豆包 / Kimi 的 KaTeX 无 `annotation`/无 LaTeX 源 → 公式无法还原、复杂公式导出会错乱（非公式内容正常）。

**→ 1.0 首次上架 Chrome Web Store**
* 全功能回归 + 500+ 轮压测复测 + 隐私零上传承诺写入官网/商店描述 + 商店素材；`package.json` version 升 1.0。

### 1.0 之后（本期不投入开发资源）

* **1.x**：导出为 CSV/Excel（P2）。
* **1.5**：跨平台对话合并导出（P1 杀手功能，需专门 UX 资源打磨跨页面操作引导）——基于已有 Adapter + ConversationModel 增量实现。
* **2.0**：导出内容智能摘要与结构化提炼（P2 杀手功能，BYOK 为主 + Chrome 内置 AI 降级）。

### 本阶段（迈向 1.0）严禁编写的代码

* 禁止跨平台合并队列逻辑（留 1.5）、AI 摘要/提炼逻辑（留 2.0）。
* 禁止任何把对话内容上传到自有服务器的代码——核心导出 100% 本地；仅 Notion API / Google Drive 等用户主动发起、本就联网的功能可联网。
