---
name: session-2026-06-progress
description: 进度快照（2026-06-02 收工）— 当前 V0.17.3、10 平台、3 集成+反馈、距 1.0 的待办清单
metadata:
  type: project
---

# 进度快照（截至 2026-06-02 收工）

## 当前状态
- **版本 V0.17.3**，`main` 与 `origin/main` 完全同步，工作区干净。
- **测试 153 项全过**，`npm run build` 绿。dist ~5.7MB（MathJax 1.8MB 已懒加载）。
- **所有 P0+P1 里程碑（M0–M15）完成** + 大量增量。

## 已支持能力总览
- **10 平台**：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral / 通义千问（每个真实 HTML jsdom 验证、导出层零改动）。
- **6 导出格式**：矢量 PDF / 高保真 Word / 图片长图 / Markdown / TXT / JSON。
- **3 集成目标**：Notion（BYOK，联调过）/ Google Docs（OAuth 一键，联调过）/ Obsidian（obsidian:// 本地 URI）。
- **功能**：选择性导出、导出预览+元数据编辑、思考过程、PDF 高度自定义、自定义文件名、设置页、**10 语 i18n + RTL**、阿语 PDF 友好拦截（Word 阿语正常）。
- **反馈闭环**：提建议 / 报告问题 → 共享 `browserextensions.co/feedback?app=aichatsnapper`（扩展零传输、不破隐私承诺）。
- **上架素材**：`docs/privacy-policy.md`（含 Google Limited Use）+ `docs/store-listing.md`（中英、10 平台）。

## 明天/后续待办（按优先级）

### A. → 1.0 收尾（主线）
1. **全功能真机回归冒烟**：10 平台 × 6 格式 + 选择性/预览/多语言/Notion/GDocs/Obsidian 各过一遍，清掉历史「待冒烟」标记。
2. **500+ 轮长对话压测复测**（M5 发布门槛，之前 520 条 ~0.6s 达标，复测确认）。
3. **官网上线**（用户自建项目）→ 把 `docs/privacy-policy.md` 挂到隐私 URL；建**共享** `/feedback` 页读 `?app&type&v&platform&lang` 预填。
4. 隐私 URL 填进：Chrome 商店隐私字段 + Google OAuth 同意屏；OAuth 从测试转生产走品牌验证（drive.file 轻量）。
5. 商店截图素材。
6. `package.json` 升 **1.0.0** 上架。

### B. 待真机冒烟的近期功能（用户自己测，发现问题再修）
- Obsidian obsidian:// 跳转（需装 Obsidian 桌面版；短对话一键、中文长对话降级 .md）。
- 反馈两个入口（官网页未建前指向占位 URL）。
- M13 图片导出已确认 OK；Notion/GDocs 已联调。

### C. 1.x 增量（不挡 1.0）
- PDF 阿拉伯语整形（reshaper+bidi 懒加载模块，懒加载按需字体）。
- 借鉴 Save-to-Drive：①右键菜单触发导出 ②导出后「打开/在文件夹显示」按钮。
- 更多云目标：OneDrive/Dropbox（OAuth 同 GDocs）、WebDAV（一个协议覆盖坚果云/Nextcloud）、Obsidian Local REST API（无长度限制）。
- 豆包/Kimi 公式无 LaTeX 源 → 通用兜底（解析页面 script 数据块取原文，平台特定、暂缓）。
- 更多平台：Copilot（Web Component 较重）、文心/元宝/智谱等。

### D. 跨插件复用（回 Web Snapper 复盘时）
- 与 Web Snapper（`C:\My_Works\PageCatcher`，同栈）建 shared core：本品给它 10 语 i18n + 矢量导出；本品引用其截图引擎/history/branding。
- `feedback.ts` 已是共享入口的雏形（纯函数、两扩展通用），首批可抽。

## 关键约定提醒（明天接手别忘）
- 每次代码改动 bump patch 版本 + `npm run build` 同步 dist/manifest。
- 加平台 checklist 见 [[deepseek-adapter]]；各平台角色判据不同、**必须真实 HTML jsdom 验证**（样例 HTML 含真实对话、`/*.html` 已 gitignore 不入仓）。
- 新增「上报/反馈」类功能死守红线：扩展零传输到我方、诊断走剪贴板不走 URL/POST（见 §四）。
- i18n 加键必须 10 语补齐（`tests/i18n.test.ts` 强制 key 一致）。
