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

> 本节是**实战避坑总索引**（开发时必读）。具体踩坑条目已**按功能分类外迁到 `docs/pitfalls/`**，做对应功能前【按下表只读相关文件】即可，避免每次加载全部历史坑。
> 产品功能优先级表（杀手/特色/基础功能）见 `DEV-HISTORY.md`——P0/P1 均已实现，留作产品决策溯源。

### 按任务调取避坑文件（做某功能前读对应文件）

| 你要改的东西 | 先读 |
|---|---|
| content script 注入 / Service Worker / 权限 / 平台识别 / 消息类型 | `docs/pitfalls/00-架构通用.md` |
| 任意平台 Adapter / `dom-to-blocks` walker / 去重 / 虚拟滚动 / 图片·SVG 抽取 | `docs/pitfalls/01-抓取-DOM抽取.md` |
| 矢量 PDF / pdfmake / offscreen / 字体下载·降级 / MathJax 公式 / 图片内联 | `docs/pitfalls/02-导出-PDF.md` |
| 高保真 Word（docx）/ 公式 PNG / 图片内嵌 / 列表编号 | `docs/pitfalls/03-导出-Word.md` |
| 图片 / 长图分享卡片 / html2canvas / 切片 | `docs/pitfalls/04-导出-图片.md` |
| 选择性导出 / 页内 checkbox / Shadow DOM / 浮动面板 / 重注入 | `docs/pitfalls/05-选择性导出-页内UI.md` |
| 界面多语言 / locale / RTL / manifest 本地化 / 阿语 | `docs/pitfalls/06-i18n多语言.md` |
| Notion API / Google OAuth·Drive / 用户反馈 / 隐私合规 | `docs/pitfalls/07-联网集成.md` |

> 跨多个分类的改动（如改图片内联同时影响抓取与 PDF）→ 读相关的几个文件。不确定归属时先读 `00-架构通用.md`。
> 各文件内的坑沿用统一写法：`❌` 标失败方案（必带「失败现象 + 根因 + 正确替代」），`✅` 标已落地能力。

### 全局红线（任何功能都适用，常驻本文件）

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

1. **本次开发遇到过「试了不行」的方案？** → 必须在 `docs/pitfalls/` **对应分类文件**（按 §四 索引表归类）追加一条 `❌` 条目，写明：失败现象、根本原因、正确替代方案。不得只写「不要用 X」，必须写清楚**为什么不行**。无现成分类才在 §四 索引表新增一行 + 建对应文件。

2. **本次完成了一个里程碑或较大功能？** → 在 `memory/` 目录下新建或更新对应的 `.md` 记录文件，并同步更新 `memory/MEMORY.md` 索引。记录内容包括：实现方案要点、遇到的坑与解法、已知边界。

3. **本次修改了权限、架构分工、技术栈选型？** → 同步更新本文件 §二/§三/§六 中受影响的描述，保证文件始终反映**代码库现状**，而不是历史状态。

> 技术文档与代码同等重要。一个没有记录根因的「禁用」条目，下次遇到相同场景时仍会重试；一个过时的里程碑描述，会导致后续 AI 会话做出基于错误前提的决策。

---

## 六、 开发阶段路线图 (Milestone Roadmap)

> **当前状态（2026-06-18，V1.0.2 — 已上架，Google Docs 已恢复）**：🎉 **所有 P0 + P1 功能（M0–M15）均已完成**并已上架 Chrome Web Store（扩展 ID `bnneoiofmanhbcemneehlejkmpfgoeem`）；1.0.2 把首发暂下线的 Google Docs 重新打开（OAuth 客户端已用稳定扩展 ID 在 Google Cloud 登记）。
> **10 平台**：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral / 通义千问（国内外主流通吃）。
> **导出格式**：Markdown / TXT / JSON / 矢量 PDF / 高保真 Word / 图片长图卡片。
> **集成目标**：Notion 原生块 / Google Docs 一键 OAuth / Obsidian 本地 URI / 用户反馈（共享官网表单）。
> ✅ **Google Docs 已恢复（1.0.2，2026-06-18）**：上架拿到稳定扩展 ID 后，在 Google Cloud 建「Chrome 扩展」型 OAuth 客户端（最小 `drive.file` 范围），`SHOW_GDOCS=true` + manifest 恢复 `identity`/`oauth2`/`googleapis.com` + 商店材料(listing/assets-brief/privacy-policy)恢复 Google 文案。详见 `memory/release-1.0-prep.md`。
> **导出层与平台解耦红线**：每次新增平台/格式均验证「导出层零改动」成立。
> 📜 **完整进度叙事 + M0–M15 各里程碑实现要点/已知边界 → 见 `DEV-HISTORY.md`**；更细的逐里程碑记录见 `memory/m*.md` 与 `memory/*-adapter.md`。**历史进度不再内联本文件**，CLAUDE.md 只保留定位/技术栈/架构/避坑/决策/速查表。

> **1.0 状态**：✅ 已上架 Chrome Web Store；1.0.2 已恢复 Google Docs（OAuth 配好）。仍未做（不阻塞）：PDF 阿语整形（M12 续，可选）、500+ 轮压测复测。**1.0 之后**：CSV/Excel(1.x)、跨平台合并导出(1.5)、AI 摘要(2.0)。

> **跨插件复用决策（与用户对齐）**：另有 Web Snapper（整页捕获插件，`C:\My_Works\PageCatcher`，同栈 Vite+TS+Vue+MV3）。**两者导出引擎是两套不同哲学**——Web Snapper=栅格截图快照（capture.ts 逐屏拼图 + glyphless 隐形文本层 PDF）、本品=矢量从模型重排（pdfmake/docx）；故高层导出器**不可直接互换**，真正可共享的是【基础设施(settings/i18n/filename/branding/license/history/Shadow DOM) + 截图引擎 + 交叉的矢量序列化器】。**方针**：两者都在开发中 → **现在机会式搬模块、不搬架构**（M13 本可搬 Web Snapper 截图引擎，但因本品渲自有干净 HTML、html2canvas 够用，未搬）；**先做完 AI Chat Snapper（→1.0）**；**回到 Web Snapper 复盘时才正式建 shared core 双向打通**（届时把本品 10 语 i18n + 矢量导出给 Web Snapper、本品引用其截图引擎/history/branding）。
>
> **离线承诺微调（已对齐）**：核心导出 + 拉丁文 100% 离线、对话数据零上传；**CJK/阿语字体首次按需下载并永久缓存**（仅下载公共字体文件、不含用户数据），而非全部打包。
>
> *M4 偏离说明*：原计划「Playwright 每日跑真实平台」因需登录态、CI 存凭证不现实而**未做**；改为 jsdom fixture 回归 + 真实用户失败上报作为线上监控机制。Playwright（加载扩展跑本地 fixture 页）可作为后续可选增强。
>
> **路线图微调（已与用户对齐）**：highlight.js 代码着色 tokenize 层、KaTeX→SVG/PNG 渲染管线**下沉到 M5(PDF)/M6(Word) 各自的真实消费点**——MD/TXT 只需原文 `$..$` LaTeX + ```lang 围栏，无需渲染（符合代码克制）。CJK 在 MD/TXT 靠 UTF-8 自动保真，字体内嵌是 PDF 专属问题（M5）。
>
> 下表为按依赖关系排定的 0.x 路线图。用户拍板「大 v1」——**所有 P0 + P1 功能压进首发 1.0**；P2（CSV/Excel）、跨平台合并导出、智能摘要留到 1.0 之后。每完成一个里程碑，按 §五 规则更新本节状态、补 `memory/`、迁坑到 `docs/pitfalls/` 对应分类。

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
| M15 | V0.16 | Google Docs 一键 OAuth 直传 | ✅ client_id 已配（1.0.2 恢复上线） | `m15-gdocs.md` |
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
