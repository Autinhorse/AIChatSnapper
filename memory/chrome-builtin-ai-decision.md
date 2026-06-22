---
name: chrome-builtin-ai-decision
description: Chrome 内置 AI（Gemini Nano）为何只能做 2.0 摘要的降级档而非主力引擎
metadata:
  type: project
---

预研结论（2026-06-22）：评估 Chrome Built-in AI（底层 Gemini Nano，`chrome.languageModel` / Prompt API）能否作为 2.0「智能摘要」的 AI 引擎。

**决策：不做主力，仅作 2.0 的可选「零成本本地降级档」。主力永远是 BYOK（用户自带 OpenAI/Claude/Gemini key）。**

**Why（根因，都是硬否决项）：**
- 硬件门槛极高：需 ~22GB 空闲磁盘 + 16GB 内存或 4GB 显存 GPU，模型本体 2.7–4GB 首次按需下载。目标付费人群（律师/合同整理）多用集显轻薄商务本，绝大多数跑不动。
- 语言能力弱：Chrome 149 仅支持英/西/日/德/法 5 种输入输出，**不支持中文/阿语**。本品 10 语、国内平台占一半 → 单独的否决项。
- 平台受限：仅桌面 Win10/11、macOS 13+、Linux、Chromebook Plus 的 ChromeOS；Android/iOS/普通 ChromeOS 全不支持。

**How to apply（真到 2.0 做摘要时）：**
- 默认路径 = BYOK，覆盖所有人/所有语言/零硬件门槛。
- 内置 AI 仅在 `await LanguageModel.availability()` 检测可用 + 内容是支持语种时，才悄悄亮出「本地摘要（免费/离线）」入口；不可用就当它不存在（特性探测 + 优雅降级，绝不假设可用）。
- 扩展接入：manifest 声明 `"permissions": ["languageModel"]`，调 `chrome.languageModel` / `LanguageModel` 全局。⚠️ 旧的 `aiLanguageModelOriginTrial` 权限已过期作废，别照抄老教程。
- 扩展自 Chrome 138 起稳定可用此 API。

注意：AI 摘要属 2.0，现阶段（迈向/守住 1.0）CLAUDE.md 明确禁止写 AI 摘要逻辑。此条仅为预研备查，避免下次开 2.0 重新论证。关联 [[release-1.0-prep]]。
