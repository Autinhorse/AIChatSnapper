---
name: session-2026-06-23-progress
description: 进度快照（2026-06-23）：1.5 跨平台合并导出第 1–5 步已落地并 push；明天从这条 + v1.5 设计文档接手
metadata:
  type: project
---

进度快照 **2026-06-23**（明天接手先看这条 + [[v1.5-cross-platform-merge-design]]）。

**当前版本 1.0.18，已 commit + push 到 main**（commit `811b2e8`）。1.0 已上架 Chrome Web Store；本阶段在做 **1.5 跨平台合并导出**（用户拍板：1.5 先于 2.0 AI 摘要）。

**今天完成（1.0.15→1.0.18）——1.5 第 1–5 步全部落地：**
- 历史地基 `src/shared/history.ts`（IndexedDB 存完整 ConversationModel，upsert 去重，上限 200）。
- 合并组装 `src/shared/merge.ts`（多对话→单 Conversation，每对话一章 system 分隔 + L1 标题，TOC 进 preface，子消息加章号前缀；走现有 Serializer 零改动）。配 `tests/merge.test.ts`。
- 全屏历史页 `src/history/`（列表/搜索/单条删/清空/多选合并；单选导原始对话、多选 merge 且 skipHistory；⟳ 刷新 + 重新获焦自动重读）。列表带「上次导出格式」徽标 + 平台色块头像。
- 接线：`EXPORT` 加 `skipHistory`；SW 在 EXPORT/Notion/GDocs 成功后 `recordExport`；popup 加「导出历史 / 合并」入口；i18n 10 语补 `history` 段。
- 全套 226 + 新增 4 条 merge 测试全过；`npm run build` 通过。

**⚠ 明天第一件事：复现/确认用户报的「导出 PDF 后历史页看不到」**——已加刷新/自动重读（多半是没重载扩展或历史页未刷新）。若重载扩展后导出仍为空 → 看 Service Worker 控制台有无 `[AIChatSnapper] SW 收到 EXPORT` 与 `recordExport 失败` 日志，定位是否落库本身有 bug。

**明天可继续的待办（详见 [[v1.5-cross-platform-merge-design]] 末尾「已知缺口/边界」）：**
- 合并导出图片自包含：`recordExport` 落库时就内联图片（需 doExport* 回传内联后的 conversation）。
- Obsidian 导出走 obsidian:// URI 不经 SW → 暂未自动落库，补上。
- 可选：导出时顺带生成小缩略图存历史条目（复用 M13 图片卡片管线；代价是每次多渲一次 + 存储变大，待用户拍板）。
- 分隔消息 `role:'system'` 在 MD/TXT 渲出「系统」标签（轻微观感），如要更干净需 Serializer 支持「无角色标签的结构块」。

**1.0.20：历史改「流水账」不去重（2026-06-24）。** 用户报 bug：同对话导成 PDF/PNG/TXT 互相覆盖、只剩最后一条。根因 = 去重键 `url||platform:title` 不看格式/内容。用户在 3 选项里拍板【完整流水账，不去重】：`recordExport` 每次都新建独立 id 条目，不再 upsert/复用；`history.ts` DB 升 v2、删 `key` 唯一索引（onupgradeneeded 保留旧数据仅删索引）、移除 `sourceKey/getByKey` 与 `ConversationHistoryEntry.key` 字段。**副作用（用户已知并接受）**：条目增长快、易触 MAX_ENTRIES=200 淘汰；合并候选列表可能出现同内容多行。**附带解决**：上版「同名合并 upsert 覆盖」限制随之消失（合并现在每次也独立留底）。230 测试全过 + build(1.0.20) 通过。**未 commit/push/打包**（等用户发话）。

**1.0.19：合并产物也落历史了（2026-06-23）。** 原设计合并走 `skipHistory:true` 不回灌；按用户要求改为【合并产物也存历史，但标记 `isMerged`】。改动：`history.ts` 加 `isMerged` 字段 + `recordExport(conv, target, {isMerged})`；`messages.ts` EXPORT 加 `recordAsMerged`；SW 落库透传；`history/App.vue` 合并不再 skipHistory、`recordAsMerged=true`，单条重导出沿用源条目 isMerged，列表加「合并」徽标，**多选里含已合并条目时拦截**（`cannotRemerge`，防嵌套包壳/章号错乱），i18n 10 语补 `mergedBadge/mergedHint/cannotRemerge`。已知边界：合并文档 url 为空 → 去重键退化 `platform:title`，**同名合并会 upsert 互相覆盖**（想并存多份给不同标题）。230 测试全过 + build 通过。

**上架材料已为 1.5 更新（合规要点，2026-06-23）：** 1.5 首次把【对话全文】留存本地（IndexedDB 历史，上限 200，含内联图）→ 与旧隐私政策「processed in memory… not retained」措辞冲突，已改 `docs/privacy-policy.md`（§1 摘要 / §2 访问 / §6 本地存储新增「Export history」段 / §9 保留删除 / Last updated→06-23）。`docs/store-listing.md` 加了「跨平台合并导出」功能条（中英）+ Single purpose 补 merge + 数据披露注明本地历史不外传。**权限/manifest 不用改**（IndexedDB 免权限、合并无新 host），后台数据披露仍全「No」。真要上 1.5 时记得把 privacy-policy 内容同步到官网 `/aichatsnapper/privacy`。

关联：[[bump-patch-every-change]]、[[release-1.0-prep]]、[[m7-selective-export]]、[[v1.5-cross-platform-merge-design]]、[[store-keyword-spam-rejection]]。
