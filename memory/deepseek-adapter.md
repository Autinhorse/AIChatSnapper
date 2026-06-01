---
name: deepseek-adapter
description: DeepSeek 平台适配器（第 4 个平台）— 选择器、角色按内容容器判、代码块语言取不到的边界
metadata:
  type: reference
---

# DeepSeek 适配器（chat.deepseek.com，V0.16.2）

第 4 个支持平台。架构解耦再次验证：只新增 `deepseek.ts` + 加 `Platform` 枚举 + 各注册点，**导出层零改动**。

## DOM 锚点（2026-06-01 真实 HTML 核对）
- 消息：`.ds-message`
- 助手正文：`.ds-assistant-message-main-content`（= `.ds-markdown`；KaTeX 带 `annotation encoding="application/x-tex"` 原文 LaTeX）
- 用户文本：`.fbb737a4`（哈希类，脆弱）
- **角色判定**：`el.querySelector('.ds-assistant-message-main-content') ? 'assistant' : 'user'`——**靠内容容器，不靠哈希类**（DeepSeek 类名全哈希、改版即变；用户区分类 `d29f3d7d` 同样脆）。同 Claude 按 `.standard-markdown` 划界的思路。
- 用户为纯文本（DeepSeek 不渲染用户 Markdown）→ 取 `.fbb737a4` innerText 按空行分段（同 ChatGPT 用户处理）。

## 改动点（加平台的 checklist）
1. `conversation.ts` `Platform` 加 `'deepseek'`（TS 强制补全 `PLATFORM_NAME`/`TITLE_SUFFIX` 等 `Record<Platform,…>`）。
2. `messages.ts` `detectPlatform` 加 `chat.deepseek.com`。
3. `serializers/common.ts` `PLATFORM_NAME.deepseek='DeepSeek'`；`adapters/shared.ts` `TITLE_SUFFIX.deepseek=/…DeepSeek$/`。
4. `manifest.ts` content_scripts.matches 加 `https://chat.deepseek.com/*`。
5. `adapters/index.ts` 注册 `deepseekAdapter`。
6. Popup `SUPPORTED` + `platformLabel` 加 deepseek。
7. `tests/fixtures.ts` 加合成 `DEEPSEEK_HTML` + `adapters.test.ts` 测试。

## 坑 / 边界
- **❌ 代码块语言取不到**：DeepSeek 语言在 `.md-code-block-banner`（banner）而非 `<code class="language-*">`，`codeLang` 读不到 → 代码无语言标签（内容完整、仅缺高亮语言）。banner 短文本被代码启发式当「pre 外短文本」丢弃，不会变游离段落。补语言要 walker 特判 banner（耦合平台、暂不做）。
- 类名全哈希 → 改版风险高，靠 M4 监控 + 用户上报。
- 验证方法：`new JSDOM(html)`（先剥 style/link/script）挂 globals → `await deepseekAdapter.extract()` → 序列化 MD 看输出（一次性 `verify-*.mts`，gitignore 已挡；真实 HTML 含对话、`/*.html` 已挡不入仓）。

## 相关
- [[m3-claude-gemini-adapters]]（同构 extractByTurns + 按内容容器判角色）、[[m1-conversation-model]]（messageKey/walker）。
