---
name: m7-selective-export
description: M7 选择性导出 — 页面浮动工具条 + Shadow DOM checkbox + Shift 范围选 + 两态选中模型 + messageKey 对齐
metadata:
  type: project
---

# M7 — 选择性导出（Checkbox 多选 + Shift 范围）（V0.8）

让用户勾选要导出的消息，仅导出选中。**入口在 Popup「选择导出」按钮**（修了初版「常驻浮动 launcher 要等 content script 注入才出现」的耦合坑，见下）。两个导出入口：Popup「一键导出全部」+ 页面浮动面板「导出选中」。

## 实现要点
- **入口/触发**：Popup「选择导出」点击 → `ensureContentScript(tabId)` 注入就绪 → `sendToTab(SET_SELECTION_MODE{on:true})` → `window.close()` 让用户在页面勾选。messages 加 `SET_SELECTION_MODE` 请求 + `SELECTION_MODE` 响应。
- `src/content/selection.ts`：单例 `SelectionController`；`initSelectionUI(adapter)` 只创建不显示，`setSelectionMode(on)` 进/出。
  - 浮动面板（Shadow DOM，右下角）**按需挂载**、退出即移除（不常驻 launcher）：全选/全不选 + 已选 N/M + 格式 chips PDF/Word/MD/TXT/JSON + 导出选中 + 退出。
  - 每条消息注入独立 Shadow DOM checkbox（贴左上角）；Shift+点击范围选；MutationObserver 重注入。
- Adapter 暴露 `messageSelector`+`roleOf`（`types.ts` 接口加；三适配器把内联 roleOf 提成常量），`messageKey` 从 `shared.ts` 导出 → 选择 UI 与抽取期用同一 key 对齐。
- `extractConversation(platform, spec, opts?)` 加 `ExtractOptions.keep?: (key)=>boolean`，采集后排序前 `entries.filter(([key])=>keep(key))`。`adapter.extract(opts)` 透传。
- 导出：content→SW `chrome.runtime.sendMessage({type:'EXPORT', conversation, format})`，**messages 协议零新增**（复用 BackgroundRequest.EXPORT，文本/pdf/docx 全复用）。

## 坑与解法（详见 CLAUDE.md §四 选择性导出节）
- **❌ 入口别做成 content script 常驻浮动 launcher**：扩展更新后旧页面 content script 失联，launcher 要等 Popup 触发注入后才出现 → 用户实测「先导出全部，右下角才冒出选择按钮」。正解：入口放 Popup（点击时 ensureContentScript 保证就绪），页内面板只作被唤起的 UI、退出即移除。
- **选中态对齐靠 messageKey**，别另造 ID——复用抽取引擎已有的去重 key，过滤即 `filter(keep(key))`。
- **❌ 单个 selected 集会漏虚拟滚动未挂载消息**：默认全选须用**两态模型** `allExcept`(deselected 集，选中=key∉deselected，默认) / `only`(selected 集，「全不选」后切此态)；离屏消息在 allExcept 下天然算选中，导出逐屏采全后按态过滤。
- **checkbox 绝对定位**需消息元素 `position:relative`：static 时临时设、退出还原（restorePos Map）。
- **MutationObserver 重注入** debounce 200ms + 幂等（hosts.has 跳过），否则插入 host 自触发 mutation 抖动。退出时断 observer + 清 timer + 移 host + 还原 position。
- 全 UI 各挂独立 Shadow DOM 隔离宿主 CSS；按钮 mousedown preventDefault 不清页面文字选区。

## 验证 / 边界
- `tests/selection.test.ts`(6)：`extract({keep})` 过滤（false/true/allExcept/only 风格）、`messageKey` 与 id 对齐、`messageSelector` 暴露。`npm test` 79 项 + build 通过。
- 已知边界：「已选 N/M」的 M 仅计当前已挂载（ChatGPT 虚拟滚动，导出仍采全）；relative 注入个别站点布局可能轻微偏移；页内工具条/checkbox 定位、Shift 选、动态重注入**待真实页面冒烟**。
- 相关：[[m1-conversation-model]]（messageKey/抽取引擎）、[[m3-claude-gemini-adapters]]（三适配器选择器）、[[m5-vector-pdf]]/[[m6-docx]]（导出管线）。
