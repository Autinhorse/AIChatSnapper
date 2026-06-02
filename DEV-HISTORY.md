# AI Chat Snapper — 开发历史进度（从 CLAUDE.md 析出）

> 本文件保存**历史进度叙事**与 **M0–M15 各里程碑的实现要点 / 已知边界**。
> 这些内容是「已完成的存档」，日常开发不必每次加载，故从 `CLAUDE.md` 析出到此。
> **`CLAUDE.md` 仍保留**：项目定位、技术栈、架构分工、实战避坑（§四）、标准决策、里程碑速查表。
> 每个里程碑另有更细的记录在 `memory/m*.md` 与 `memory/*-adapter.md`。

---

## 进度叙事快照（V0.4 → V0.17.1，按完成顺序）

> **当前状态（2026-05-29）**：✅ **M3 三平台统一适配完成（V0.4）**。新增 Claude（`[data-testid=user-message]` / `.font-claude-message`）+ Gemini（`user-query` / `model-response` + `.markdown`）适配器，复用共享 `extractByTurns` + `dom-to-blocks` walker（walker 加了跳过 button/svg/aria-hidden 等非内容元素的抗噪）。**导出层（serializers/SW）零改动**——解耦红线验证通过。Popup 放开三平台。`npm run build` 通过。**三平台均已用真实页面 HTML 经 jsdom 验证**：Claude（修选择器 `.font-claude-message`→`.font-claude-response`）、Gemini（修 sr-only「You said」、标题去「Google Gemini」后缀）、ChatGPT。✅ **M5 矢量 PDF 本地导出完成（V0.6，🏆 杀手功能）**：Offscreen Document（`chrome.offscreen`）渲染 pdfmake 矢量 PDF（文字可选可搜）→ Blob URL → SW `chrome.downloads`。覆盖文字/标题/列表/表格/引用 + **代码语法高亮**（highlight.js→着色 run）+ **按需 CJK 字体**（检测中文才下载 Noto Sans SC、CacheStorage 缓存、之后离线）+ **块级公式 MathJax→SVG 矢量** + 分页/页脚。**修复 pdfkit ToUnicode 计数 bug**（CJK PDF 可复制可搜索，见 §四）。520 条消息压测 ~0.6s / 0.7MB。`npm run build` + `npm test` 通过。⚠️ offscreen 渲染（公式视觉、超大文件下载）需真实页面冒烟。✅ **M6 高保真 Word (.docx) 导出完成（V0.7）**：`docx`(9.x) 在 offscreen `Packer.toBlob`→Blob URL→SW `chrome.downloads`。纯函数 `buildDocx`（`shared/docx/doc-builder.ts`，镜像 `doc-definition.ts`，可 vitest 测）覆盖文字/标题/列表(有序编号实例随用随建+无序 bullet+嵌套)/表格/引用/**代码着色**（复用 highlight.js→着色 `TextRun`+等宽+灰底）/行内公式(Unicode)/**块级公式 MathJax→SVG→PNG 内嵌**（offscreen `math-png.ts` 预光栅化，纯函数同步查表注入）。**CJK 不下载/不内嵌字体**——docx 只记字体名、由 Word 本机回退（与 PDF 的内嵌路径相反，故不做 `degradeScripts`）。`npm run build` + `npm test` 通过。⚠️ offscreen 实际 .docx 渲染（公式 PNG 视觉、Word 打开保真）需真实页面冒烟。✅ **M7 选择性导出完成（V0.8）**：**Popup「选择导出」为入口**（点击 → ensureContentScript 注入就绪 → 通知 content script 弹出页面右下角浮动面板 → 关闭弹窗让用户勾选），不再常驻浮动 launcher。浮动面板（Shadow DOM）含全选/全不选 + 格式 chips + 导出选中 + 退出；每条消息 Shadow DOM checkbox + Shift 范围选 + MutationObserver 重注入（`content/selection.ts`）。选中态按 `messageKey` 存内存（两态模型 allExcept/only 兼顾「默认全选含虚拟滚动未挂载消息」与「全不选」），`adapter.extract({keep})` 逐屏采集后按 key 过滤；导出走 content→SW `EXPORT` 复用现有管线。Adapter 暴露 `messageSelector`+`roleOf` 供 UI 枚举同一批消息对齐 key。`npm run build` + `npm test`（79 项）通过。⚠️ 页内面板/checkbox 定位、Shift 选、动态重注入需真实页面冒烟。✅ **M8 自定义文件名 + 设置页 + Popup 完善完成（V0.9）**：`shared/settings.ts`（`chrome.storage.local` 存设置 + 纯函数 `buildBase/buildNameBase` 文件名模板，可 vitest 测）；Options 页（`src/options/`，`options_ui` open_in_tab，@crxjs 自动发现）——文件名模板 `{title}{date}{time}{platform}` + 实时预览 + 默认格式 + 下载子目录，防抖自动保存；SW 导出按模板生成文件名（共用 `{subdir,base}`）；Popup 记忆上次格式 + 设置入口；浮动面板默认格式跟随设置。`npm run build` + `npm test`（89 项）通过。✅ **M9 导出思考过程 / 推理步骤完成（V0.10）**：设置项 `includeThinking`（默认关）；`content/thinking.ts` 通用抽取器（候选选择器 + 文案 toggle 兜底，`excludeSelector` 防把答案误当思考）；三适配器 assistant 在 `includeThinking` 时抽思考块置于答案前；`ExtractOptions.includeThinking` 经 content/index + 浮动面板穿参；Options 页加开关。序列化层 M2 已支持（MD `<details>`、TXT `[思考过程]`、PDF/Word thinking 分支、JSON 原样）。`npm run build` + `npm test`（95 项）通过。⚠️ 思考块选择器 best-effort，**需真实推理模型对话校准**（仅推理模型才有该 UI）。✅ **M10 PDF 高度自定义完成（V0.11）**：`PdfOptions` 扩展 pageSize/margin(narrow·normal·wide)/fontSize(8–16, 标题按比例缩放)/theme(浅·深, 深色整页 background 铺底 + 调色板)/toc(目录列各用户提问、可跳转)/headerMeta(来源时间开关)；`doc-definition` 引入 `Palette` 模块级调色板 + `buildStyles(base)` 动态字号；`Settings.pdf`(嵌套, loadSettings 深合并) → background 透传 RENDER_PDF options → offscreen 注入 font/renderMath；Options 页加 PDF 自定义区。`npm run build` + `npm test`（100 项）通过。⚠️ 深色/TOC/字号真实 offscreen 渲染待冒烟。✅ **M11 轻量导出预览 + 关键字段编辑完成（V0.12）**：独立预览页（`src/preview/`，vite 显式登记）——Popup「预览并编辑后导出」抽取后存 `chrome.storage.local` 再 `tabs.create` 打开；预览页只读渲染（`shared/preview.ts` `previewBodyHtml` 纯函数 HTML，文本全转义）+ 编辑标题/前言/时间戳(datetime-local)/文件名/格式 → 导出应用编辑。模型加 `Conversation.preface`（各序列化器在正文前渲染）；`EXPORT` 加 `filenameBase` 覆盖。`npm run build` + `npm test`（109 项）通过。✅ **M12 界面多语言完成 + RTL（UI 部分）（V0.13）**：vue-i18n（legacy:false）10 语（zh/en/ar/ja/ko/es/fr/de/pt/ru）覆盖 Popup/Options/预览/浮动面板；`shared/i18n/`（`resolveLocale` 归一化回退 + `chrome.i18n.getUILanguage` 自动识别 + `applyDir` 设 `html[dir/lang]` RTL 镜像）；`Settings.locale: 'auto'|码`，设置页语言下拉即时切换。`npm run build` + `npm test`（114 项）通过。✅ **Word 阿语 RTL 完成（V0.13.1）**：`conversationHasArabic` 检测 → docx 默认 run `rightToLeft` + 段落右对齐（Word 原生整形阿语字形，故纯阿语对话即得正确连写+方向+对齐）。⚠️ **PDF 阿语整形仍未做**——pdfmake/pdfkit 不做阿语 shaping+bidi，需 reshaper 管线（见 §四），留作单一插件内的懒加载模块后续。✅ **已加友好拦截（V0.16.1）**：检测到对话含阿语 + 目标 PDF 时，三处入口（Popup/预览/浮动面板）友好提示 `common.arabicPdfUnsupported`「阿语暂不支持 PDF，请用 Word/Markdown」并中止（PNG 走 html2canvas 浏览器整形、阿语正常，不拦）。这样阿语用户不会拿到坏 PDF，可安心进 1.0；阿语 PDF 整形作为 1.x 增强。✅ **新增 DeepSeek 平台（V0.16.2，第 4 个平台）**：`content/adapters/deepseek.ts`——`.ds-message` 为消息、助手正文 `.ds-assistant-message-main-content`(=.ds-markdown，KaTeX 带 annotation 原文 LaTeX)、用户文本 `.fbb737a4`（哈希类，但**角色靠「是否含助手正文容器」判**而非哈希类）；用户纯文本按空行分段。`Platform` 加 `'deepseek'`（TS 强制补全 PLATFORM_NAME/TITLE_SUFFIX）、detectPlatform 加 `chat.deepseek.com`、manifest content_scripts 加该域、index 注册、Popup SUPPORTED+label。**导出层零改动**（解耦红线再次验证）。**真实页面 HTML 经 jsdom 跑真适配器验证通过**（5 条消息顺序/标题/代码/公式/列表均正确）。`tests/fixtures.ts` 加合成 `DEEPSEEK_HTML` 回归。`npm test`（132 项）+ build 通过。✅ **新增 Grok 平台（V0.16.3，第 5 个平台）**：`content/adapters/grok.ts`——消息 `.message-bubble`；**角色靠用户气泡的 `bg-surface-l1` 背景类判**（user/assistant 正文都在同名 `.response-content-markdown`，不能靠正文容器）；助手「Thought for Xs」推理在外层 `.thinking-container`（在正文容器之外）→ 从正文抽取天然排除思考、`includeThinking` 时从 `.thinking-container` 抽回。块公式无 `.katex-display`、是 `<p>` 内嵌 `.katex`（annotation 原文 LaTeX）→ walker 当行内 `$..$`。`Platform` 加 `'grok'`、detectPlatform 加 `grok.com`、manifest 加该域、注册。**导出层零改动**。**真实 HTML 经 jsdom 验证通过**（18 条消息完美交替、思考未泄漏、代码/公式正确）。合成 `GROK_HTML` 回归。`npm test`（134 项）+ build 通过。**现支持 5 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok。** ✅ **新增 Perplexity 平台（V0.16.4，第 6 个）**：`content/adapters/perplexity.ts`——答案引擎，回合=「提问→答案」；用户提问 `.group/query`、答案 `.prose`（混合选择器 + roleOf 判别，两者 DOM 顺序交替）；块公式用 `.katex-display`（annotation 原文 LaTeX）→ walker 块公式 `$$`。`Platform` 加 `'perplexity'`、detectPlatform 加 `perplexity.ai`、manifest 加该域、注册。**导出层零改动**。**真实 HTML 经 jsdom 验证通过**（10 条消息完美交替、代码/块公式/标题/列表正确）。合成 `PERPLEXITY_HTML` 回归。`npm test`（136 项）+ build 通过。已知边界：引用源以内联文本（如「pandas.pydata+1」）呈现、非链接脚注（后续可用 `data-pplx-citation-url` 增强）；`.prose` 是通用 Tailwind 类，个别页面可能误命中。**现支持 6 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity。** ✅ **新增豆包平台（V0.16.5，第 7 个，字节）**：`content/adapters/doubao.ts`——消息 `[data-message-id]`；**角色靠用户气泡含 `.whitespace-pre-wrap`（纯文本输入）判**；助手正文 `[data-render-engine]`（渲染 Markdown）。`Platform` 加 `'doubao'`、detectPlatform 加 `doubao.com`、manifest 加该域、注册。**导出层零改动**。**真实 HTML 经 jsdom 验证**（6 条消息完美交替、标题/列表/代码/表格正确）。**❌ 已知硬伤：豆包 KaTeX 只渲染 `.katex-html` 视觉，无 `annotation`、无 `katex-display`、DOM 里无 LaTeX 源**（实测 `\frac{`/`\sqrt{`=0，之前 grep 的 `frac` 是 CSS `--tw-numeric-fraction` 误命中）→ **公式无法还原 LaTeX，复杂分式/根号导出会错乱**（简单公式基本可读）；非公式内容（绝大多数对话）完全正常。合成 `DOUBAO_HTML` 回归（测非公式部分）。`npm test`（138 项）+ build 通过。**现支持 7 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包。** ✅ **新增 Kimi 平台（V0.16.6，第 8 个，月之暗面）**：`content/adapters/kimi.ts`——消息 `.segment-container`；**角色靠用户含 `.user-content` 判**（助手含 `.markdown`）；用户文本从 `.user-content` 抽取（排除旁边 `.segment-user-actions` 的 Edit/Copy/Share 按钮噪声）；助手正文 `.markdown`（代码块带语言）。注册同 checklist。**导出层零改动**。**真实 HTML 经 jsdom 验证**（14 条消息完美交替、用户文本干净、代码带语言 ```python/```bash 正确）。**❌ 公式同豆包硬伤**：Kimi KaTeX 无 annotation/无 katex-display/无 LaTeX 源 → 公式导出会错乱，非公式正常。合成 `KIMI_HTML` 回归。`npm test`（140 项）+ build 通过。**现支持 8 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi。** ✅ **新增 Mistral Le Chat（V0.16.7，第 9 个）**：`content/adapters/mistral.ts`——**用 `data-message-author-role`（与 ChatGPT 同款约定）判角色**；助手正文 `[class*="markdown"]`、用户 `.whitespace-pre-wrap`（排除旁边时间戳兄弟）；**KaTeX 带 annotation + katex-display → 公式完整（块公式 `$$`、原文 LaTeX）**，比豆包/Kimi 好。注册同 checklist。**导出层零改动**。**真实 HTML 经 jsdom 验证**（14 条完美交替、标题回退首条提问、用户文本无时间戳、代码带语言、块公式正确）。合成 `MISTRAL_HTML` 回归。`npm test`（142 项）+ build 通过。**现支持 9 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral。** ✅ **新增通义千问（V0.16.8，第 10 个，阿里）**：`content/adapters/qwen.ts`——混合选择器，用户 `[class*="message-select-wrapper-question"]`(正文 `question-text-card`)、助手 `[class*="message-select-wrapper-answer"]`(正文 `markdown-pc-special-class`，KaTeX 带 annotation)；哈希后缀类用属性子串选择器。`data-role` 是图标的、不可用。**站点名「千问-阿里 AI 助手」加入 GENERIC_TITLE → 回退首条提问**。注册同 checklist。**导出层零改动**。**真实 HTML 经 jsdom 验证**（14 条完美交替、标题回退、代码/公式正确）。合成 `QWEN_HTML` 回归。`npm test`（144 项）+ build 通过。**🎉 现支持 10 平台：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral / 通义千问。国内外主流通吃。** ✅ **新增 Obsidian 导出（V0.17，第三个「集成」目标，本地优先）**：`shared/obsidian.ts buildObsidianUri`（纯函数）→ Popup「导出到 Obsidian」用 `obsidian://new?vault&name&content` URI **直接在用户 Obsidian 里建笔记**——**零 OAuth、零联网、零第三方插件、零额外权限**（仅触发自定义协议），最贴合隐私优先定位。长对话（URI 超 8000 字符协议上限，CJK encode 膨胀更快）自动降级为下载 .md（放进 vault 同样可用）。设置加可选 vault 名；10 语 i18n。`npm test`（149 项）+ build 通过。⚠️ obsidian:// 协议跳转待真机冒烟（需装 Obsidian 桌面版）。其它云目标（OneDrive/Dropbox/WebDAV）按用户决策留后。✅ **新增用户反馈（V0.17.1）**：Popup 底部 + 设置页加「💡 提建议」「🐛 报告问题」→ `shared/feedback.ts buildFeedbackUrl`（纯函数）打开官网**共享**反馈页 `browserextensions.co/feedback?type=feature|bug&app=aichatsnapper&v&platform&lang`（所有扩展共用一个入口，靠 `app` 参数区分来源）。**关键合规设计：扩展只「开网页 + 把匿名诊断放剪贴板」，零数据传输到我方服务器 → 不破「零上传我方」核心承诺、扩展隐私政策零负担**（数据收集发生在网站，归网站隐私政策管）。报告问题时 best-effort 复制现有 `collectDiagnostics`（已匿名、无对话正文）到剪贴板，用户在表单**自查后主动粘贴**；URL 只带非敏感上下文（版本/平台/语言）。10 语 i18n。`npm test`（153 项）+ build 通过。⚠️ 官网反馈页待建（URL 占位）。✅ **M13 图片/长图分享卡片完成（V0.14）**：`shared/preview.ts buildCardHtml`（自包含内联样式卡片，复用 `previewBodyHtml`，含品牌署名）→ offscreen `renderImage`（**渲我们自己的干净 HTML，html2canvas 动态 import**，2x 超采样 → PNG blob）→ SW `chrome.downloads`。**绕开当年截任意网页的 html2canvas 坑**（受控 HTML、内联 hex 色不触发 Tailwind oklch 问题）。Popup/预览/设置加 PNG 档（grid-cols-6）。`npm run build` + `npm test`（119 项）通过。⚠️ offscreen html2canvas 实际渲染待真实冒烟（含超长对话 canvas 高度上限）。✅ **M14 Notion 原生块集成完成（V0.15，首个联网功能）**：BYOK（用户配 Internal Integration Token，本地存、零上传我方）。`shared/notion/blocks.ts`（纯函数 ConversationModel→Notion 原生块：paragraph/heading/code(语言映射)/list(嵌套)/table/quote/equation/思考 toggle/图片链接；内联→rich_text 含注解+inline equation+2000 字切片）+ `shared/notion/client.ts`（SW 跑：fetch + ~3req/s 限速 + 429 重试 + ≤100 块分批 append；test/search/createPage/parsePageId）。新增 host 权限 `https://api.notion.com/*`（扩展请求绕 CORS）。Options 加 Notion 卡片（Token + 测试连接 + 父页面 search 下拉/手动粘贴 URL）；Popup 加「导出到 Notion」（配好才显示）。10 语 i18n。`npm run build` + `npm test`（130 项）通过。✅ Notion 真实 Token 联调通过。✅ **M15 Google Docs 一键上传完成（V0.16，第二个联网功能）**：**改为真·一键 OAuth 直传**（用户拍板：要一键、不要手动过渡）。`chrome.identity.getAuthToken`（scope 最小权限 `drive.file`）取 token → 离屏渲 docx 返回 base64 → SW `multipart` 上传 Drive 且 `mimeType=application/vnd.google-apps.document` **上传即自动转原生 Google 文档** → 返回 webViewLink。`shared/gdocs/client.ts`（401 清 token 重授权重试）；manifest 加 `identity` 权限 + `oauth2{client_id(占位待填), scopes:[drive.file]}` + host `googleapis.com`；offscreen 加 `RENDER_DOCX_B64`(Packer.toBase64String)；SW `EXPORT_GDOCS`；Popup「导出到 Google Docs」一键。**隐私不破承诺**——扩展→用户自己 Drive 直连、不经我方服务器（同 Notion 性质）。10 语 i18n。`npm run build` + `npm test`（130 项）通过。⚠️ **需用户在 Google Cloud 建 OAuth 客户端填 `manifest.ts` 的 `GOOGLE_OAUTH_CLIENT_ID` 才能联调**（同 Notion Token 的一次性设置）。

---

## M0–M15 里程碑详情（实现要点 / 判据 / 已知边界）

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


---

## 产品功能优先级（杀手 / 特色 / 基础功能）

> 从 `CLAUDE.md §四` 析出。这是 1.0 立项时的产品规格与优先级备查表；P0/P1 均已实现（状态见上方里程碑速查表），保留作产品决策溯源。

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

