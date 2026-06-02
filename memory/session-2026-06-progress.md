---
name: session-2026-06-progress
description: 进度快照（2026-06-03 收工）— 当前 V0.17.18、10 平台、本轮修了一批导出质量+图片嵌入、距 1.0 待办
metadata:
  type: project
---

# 进度快照（截至 2026-06-03 收工）

## 当前状态
- **版本 V0.17.18**，`main` 与 `origin/main` 完全同步，工作区干净。
- **测试 178 项全过**，`npm run build` 绿。
- **所有 P0+P1 里程碑（M0–M15）完成**；本轮主要是文档整理 + 一批用户实测出的导出质量修复。

## 本轮（2026-06-02→03）做的事（都已 commit+push）
- **文档瘦身**：历史进度/里程碑详情/产品功能表从 CLAUDE.md 析出到 **`DEV-HISTORY.md`**（91KB→48KB）；CLAUDE.md 只留定位/技术栈/架构/避坑/决策/速查表。
- **manifest 描述多语言**：`public/_locales/<lang>/messages.json` 覆盖 11 语（含 zh_CN/zh_TW）+ `__MSG_extDescription__` + `default_locale`（Chrome 原生 i18n，区别于 UI 的 vue-i18n，跟随**浏览器**语言）。
- **插件图标**：`AIChatSnapper.png`(512) → `scripts/gen-icons.mjs` 生成 16/32/48/128，接 manifest `icons`+`action.default_icon`。
- **PDF emoji 缺字形**：`shared/emoji.ts degradeEmoji` 按字体安全集降级（✅→✓/剔除 astral），接 `doc-definition pdfSafe`。
- **代码块换行丢失**（ChatGPT CodeMirror `<span><br>` 结构）：`dom-to-blocks.ts codeTextOf` 按 `<br>`/块行补 `\n`。
- **代码块等宽字体**：按需下载 **DejaVu Sans Mono**（含框线/弧形/块字形，JetBrains Mono 缺弧形被弃），纯 ASCII 代码用之、含 CJK 仍用 NotoSansSC。
- **长对话 PNG**：按高度切多张（每张 ≤30000px、保 2x 清晰），超 10 张截断提示。
- **Obsidian 长对话**：改 `obsidian://new?clipboard=true` 剪贴板模式（绕 URL 长度墙、直接进库），失败才降级下载。
- **深色 PDF 公式黑字**：`colorizeSvg` 给 MathJax SVG 注入主题文字色。
- **✅ 图片真正嵌入导出（重点，连踩多坑后修好）**：见下。

## 图片嵌入（本轮重点，关键经验）
- **抽取**：ChatGPT 生成图（DALL·E）回合**无 `data-message-author-role` 节点**（纯图回合），图在独立 `<div id="image-…">`（imagegen）里 → 扩选择器 `'[data-message-author-role], [id^="image-"]'` 才能纳入（光改 contentOf 没用，因为节点没被选中）。详见 [[m1-conversation-model]] 思路与 CLAUDE.md §四。
- **取字节**：**只有 SW 的 fetch 能靠 host_permissions 绕 CORS**（content fetch 受页面 origin CORS 限制）→ `background/inline-images.ts` 在 `EXPORT` 入口内联；manifest `host_permissions` 加**各平台页面源**（ChatGPT 生成图是同源 `chatgpt.com/backend-api/...` 签名图）+**跨域图床 CDN** 两类，fetch 带 `credentials:'include'`。
- **体积**：SW 内 `OffscreenCanvas` 降采样（长边>1280→缩、JPEG q0.82），每张几百 KB → 几十张全嵌、PDF 不臃肿（否则上限太小会"少数成功多数退占位"）；单图 15s 超时。
- 下游：PDF `{image,fit}` 嵌入；MD/JSON/预览天然支持 data URL；**docx 仍占位**（真内嵌需解析尺寸，未做）。

## ⚠️ 本轮事故 + 已加防线
- 一次 `git add -A` 误把**真实对话导出 .md** 提交并 push（隐私红线）→ 已 amend+force-push 清除，并在 `.gitignore` 加 `/*.md`（白名单放行 CLAUDE.md/DEV-HISTORY.md/dev-ref.md）。**教训：commit 前必查暂存区无对话/导出文件，`git add -A` 要警惕。**

## 待办（明天/后续，按优先级）

### A. → 1.0 收尾（主线，同上一快照）
1. 全功能真机回归冒烟（10 平台 × 各格式，清「待冒烟」标记）。
2. 500+ 轮长对话压测复测（M5 门槛）。
3. 官网上线 + 隐私页 URL 挂载 + 共享 `/feedback` 页。
4. 隐私 URL 填商店 + OAuth 同意屏；OAuth 转生产。
5. 商店截图素材。
6. 升 **1.0.0** 上架。
- ⚠️ 占位待填：`manifest` 的 `GOOGLE_OAUTH_CLIENT_ID`、官网 `/feedback` URL。

### B. 图片功能的已知边界（按需再修）
- **docx 图片仍是占位**（未内嵌，需解析尺寸）。
- **用户上传图（user 回合）未补抓**；**仅 ChatGPT imagegen 结构适配**——其它平台生成图/插图结构未验证，可能也需各自扩选择器。
- 图片白名单是定向的——白名单外图床/页面源取不到（退占位），按平台实测扩充。

### C. 1.x 增量（不挡 1.0）
- PDF 阿语整形（reshaper+bidi 懒加载）。
- 借鉴 Save-to-Drive：右键菜单导出、导出后「打开/在文件夹显示」。
- 更多云目标：OneDrive/Dropbox/WebDAV、Obsidian Local REST API。
- 豆包/Kimi 公式无 LaTeX 源兜底。
- 更多平台。

### D. 跨插件复用（回 Web Snapper 复盘时）
- 与 Web Snapper（`C:\My_Works\PageCatcher`，同栈）建 shared core。**已确认**：Web Snapper 走整页 `captureVisibleTab` 截屏（栅格、CORS 无关），与本品矢量路线不同，导出器不可互换；可共享的是基础设施 + 截图引擎。

## 关键约定提醒（明天接手别忘）
- 每次代码改动 bump patch 版本 + `npm run build` 同步 dist/manifest。
- **图片/抽取问题排查顺序**：选择器选没选中 → contentOf 抽没抽到 → SW 字节取没取到 → 渲染（本轮卡过第一环）。
- 加平台 checklist 见 [[deepseek-adapter]]；**必须真实 HTML jsdom 验证**（样例 HTML 含真实对话、`/*.html`+`/*.md` 已 gitignore 不入仓）。
- 反馈/上报死守红线：扩展零传输到我方、诊断走剪贴板。
- i18n 加键必须 10 语补齐（`tests/i18n.test.ts` 强制）；manifest 描述另在 `public/_locales/` 11 语。
