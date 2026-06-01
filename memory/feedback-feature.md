---
name: feedback-feature
description: 用户反馈（V0.17.1）— 提建议/报告问题导向官网表单、扩展零传输不破隐私承诺、诊断走剪贴板
metadata:
  type: project
---

# 用户反馈：提建议 + 报告问题（V0.17.1）

两个入口（Popup 底部 + 设置页卡片）：「💡 提建议」「🐛 报告问题」。

## 核心合规设计（最重要）
- **扩展只做无害两件事**：①`chrome.tabs.create` 打开官网反馈页 URL ②报告问题时 best-effort 把**已匿名**诊断复制到剪贴板。
- **扩展零数据传输到我方服务器** → 不破「零上传我方」承诺、扩展隐私政策零负担、商店审核无新增。
- 真正的数据收集发生在**网站表单**（归网站隐私政策管），用户**自查后主动粘贴**诊断 + 写描述。
- **❌ 红线**：诊断绝不走 URL 参数或 POST（那就成「扩展传输数据」要披露）。走剪贴板让用户可编辑/删敏感内容再贴。

## 实现
- `shared/feedback.ts`（纯函数，可测）：`buildFeedbackUrl('feature'|'bug', {version,platform,locale})` → **共享入口** `browserextensions.co/feedback?type=&app=aichatsnapper&v=&platform=&lang=`。**所有扩展共用同一 `/feedback` 入口，靠 `app=aichatsnapper` 参数区分来源**（不放路径里），改址只动 `FEEDBACK_BASE_URL`。只带非敏感上下文；`platform='unknown'` 与空值省略。
- Popup：`suggestFeature()`（直接开 URL）；`reportBug()`（canExport 时先 `collectAndCopyDiagnostics()` best-effort 复制匿名诊断，再开 bug URL）。底部加反馈行。
- 重构：抽 `collectAndCopyDiagnostics(): 'copied'|'downloaded'|null`（静默、不设 status），现有「复制诊断」按钮 + reportBug 共用。
- Options：反馈卡片两个按钮（`openFeedback('feature'|'bug')`）。
- 10 语 i18n `feedback.{title,suggest,reportBug,hint}`（hint 明确告知「不上传对话、诊断已匿名、请自查后粘贴」）。
- `tests/feedback.test.ts`(4)：URL 构造、上下文、unknown 省略、**参数集固定（永不夹带对话内容）**。

## 边界
- 官网**共享**反馈页 `browserextensions.co/feedback` 待建（URL 占位，改址只动 FEEDBACK_BASE_URL）。所有扩展（含 Web Snapper）共用此入口，网站按 `app` 参数路由/归类。
- 诊断复制依赖剪贴板手势（popup 点击是手势；失败降级下载 .txt，沿用 collectDiagnostics 的 CLAUDE.md §四 手势坑对策）。

## 相关
- [[m4-testing-diagnostics]]（collectDiagnostics 匿名化）、[[m15-gdocs]]（隐私承诺：扩展→用户自有云直连不经我方，反馈是「扩展→网站表单不带数据」的同源逻辑）。
