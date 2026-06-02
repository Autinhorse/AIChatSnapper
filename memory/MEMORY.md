# Memory 索引

记录跨会话的实现要点、踩坑与已知边界。每个里程碑或较大功能一条。

- [M0 脚手架](m0-scaffold.md) — Vite6+@crxjs2.4+Vue3+Tailwind v4+TS 严格的 MV3 骨架与构建配置
- [M1 ConversationModel + ChatGPT Adapter](m1-conversation-model.md) — 统一数据模型、DOM→blocks walker、JSON 导出端到端
- [M2 Markdown + TXT](m2-markdown-txt.md) — MD/TXT 序列化器、块模型定稿、highlight.js/KaTeX 下沉 M5/M6 的决策
- [M3 Claude + Gemini 适配器](m3-claude-gemini-adapters.md) — 共享 extractByTurns、三平台选择器、walker 抗噪、解耦验证、ChatGPT 虚拟滚动→异步滚动挂载
- [M4 测试 + 失败上报](m4-testing-diagnostics.md) — vitest/jsdom fixture、匿名诊断、CI、Playwright 偏离说明
- [M5 矢量 PDF](m5-vector-pdf.md) — offscreen+pdfmake、按需 CJK 字体、highlight、MathJax、**pdfkit ToUnicode 计数 bug**、perf
- [M6 Word docx](m6-docx.md) — docx 9.x、offscreen Packer、块公式 PNG 预光栅化、CJK 靠 Word 回退不内嵌、有序列表编号实例
- [M7 选择性导出](m7-selective-export.md) — 浮动工具条、Shadow DOM checkbox、Shift 范围选、两态选中模型、messageKey 对齐、keep 过滤
- [M8 设置页 + 文件名模板](m8-settings.md) — chrome.storage.local 设置、buildNameBase 纯函数、options_ui 自动发现、格式记忆同步
- [M9 导出思考过程](m9-thinking.md) — includeThinking 开关、thinking.ts 抽取器（候选选择器+toggle 兜底+excludeSelector）、三适配器穿参、序列化层已支持
- [M10 PDF 高度自定义](m10-pdf-custom.md) — 页面大小/边距/字号/深浅主题/TOC/元信息开关、Palette 调色板、buildStyles 缩放、设置深合并
- [M11 导出预览 + 元数据编辑](m11-preview.md) — 独立预览页、storage 交接、previewBodyHtml(转义)、Conversation.preface、EXPORT.filenameBase
- [M12 界面多语言 + RTL（UI）](m12-i18n.md) — vue-i18n 10 语、自动识别+手选、applyDir RTL、type-only 避免 SW 拉包、阿语导出渲染待续
- [M13 图片/长图分享卡片](m13-image-card.md) — buildCardHtml 自包含卡片、offscreen html2canvas 渲自有干净 HTML、跨插件复用决策
- [M14 Notion 原生块集成](m14-notion.md) — BYOK Token、block→Notion 映射、SW 限速队列、host_permissions 绕 CORS、parsePageId 移位坑
- [M15 Google Docs 一键上传](m15-gdocs.md) — chrome.identity OAuth(drive.file) + Drive multipart 上传转 Google 文档、docx base64 跨上下文、M0–M15 P0+P1 全完成
- [DeepSeek 适配器](deepseek-adapter.md) — 第 4 平台、选择器、角色按内容容器判（不靠哈希类）、代码块语言取不到的边界、加平台 checklist
- [Grok 适配器](grok-adapter.md) — 第 5 平台、角色靠 bg-surface-l1 背景类、思考在 .thinking-container 外层、公式无 katex-display、各平台角色判据不同
- [Perplexity 适配器](perplexity-adapter.md) — 第 6 平台、答案引擎 query/prose 混合选择器、块公式 katex-display、引用源内联文本、.prose 误命中风险
- [豆包适配器](doubao-adapter.md) — 第 7 平台（字节）、data-message-id、角色靠 whitespace-pre-wrap、公式 LaTeX 不可还原硬伤、代码塌缩 fixture 坑
- [Kimi 适配器](kimi-adapter.md) — 第 8 平台（月之暗面）、segment-container、角色靠 user-content、用户排除 action 按钮、代码有语言、公式同豆包硬伤
- [Mistral 适配器](mistral-adapter.md) — 第 9 平台、用 data-message-author-role（同 ChatGPT）、[class*=markdown] 正文、公式完整（annotation+katex-display）
- [通义千问适配器](qwen-adapter.md) — 第 10 平台（阿里）、question/answer 混合选择器、哈希类属性子串匹配、data-role 是诱饵不可用、站点名标题回退
- [Obsidian 导出](obsidian-integration.md) — obsidian://new URI 本地建笔记、零 OAuth/联网/插件、长对话降级 .md、CJK 编码膨胀、其它云目标留后
- [用户反馈](feedback-feature.md) — 提建议/报告问题导向官网表单、扩展零传输不破隐私承诺、诊断走剪贴板（红线：不走 URL/POST）
- [进度快照 2026-06-03](session-2026-06-progress.md) — 当前 V0.17.18、10 平台、本轮修了一批导出质量+图片嵌入，距 1.0 待办清单（明天接手先看这条）
- [每次改动 bump patch 版本号](bump-patch-every-change.md) — 用户偏好：每次代码改动都把 patch 位 +1，便于看出扩展已更新
