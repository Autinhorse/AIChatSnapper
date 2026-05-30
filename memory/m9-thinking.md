---
name: m9-thinking
description: M9 导出思考过程/推理步骤 — includeThinking 设置、content/thinking.ts 抽取器、三适配器穿参、序列化层已支持
metadata:
  type: project
---

# M9 — 导出 Deep Research / Reasoning Steps（V0.10）

让用户可选导出推理模型的思考过程（o1/o3、Claude 扩展思考、Gemini Thinking、Deep Research）。默认关闭——思考是中间过程，多数用户要干净的最终答案。

## 实现要点
- 设置 `includeThinking: boolean`（默认 false）；Options 页加开关；`ExtractOptions.includeThinking` 穿参。
- `src/content/thinking.ts` `extractThinking(el, {selectors, excludeSelector})`：
  1. **候选选择器**按序试（Claude `[data-testid*="thinking"]`/`[class*="thinking"]`/`[class*="reasoning"]`；ChatGPT `[*="reasoning"]`/`[*="thinking"]`；Gemini `model-thoughts`/`[class*="thought"]`）。
  2. **文案 toggle 兜底**：找 `button/summary/[role=button]` 文字匹配 `思考|推理|reasoning|thinking|deep research` 的，取其关联内容区。
  3. `excludeSelector` 防把最终答案误当思考（Claude `.standard-markdown`、ChatGPT/Gemini `.markdown`）。
  4. 命中即 `domToBlocks` → `ThinkingBlock`，否则 null（默认行为不变）。
- 三适配器 `extract(opts)` 闭包 `includeThinking`：assistant 在开启时 `extractThinking` 得到的块 **unshift 到答案前**。
- 穿参：`content/index.ts` EXTRACT_CONVERSATION 读 `loadSettings().includeThinking`；浮动面板 exportSelected 同样读设置。
- **序列化层 M2 即已支持**（无需改）：MD `<details><summary>思考过程</summary>`、TXT `[思考过程]`、PDF/Word `thinking` 分支、JSON 原样。

## 坑 / 边界
- 思考块**只在推理模型对话**出现，UI 是折叠块、类名混淆/Angular 自定义元素，**选择器 best-effort、随上游改版脆弱**（M4 监控）。
- 无真实推理页 fixture（样例 HTML 禁提交）→ 合成 DOM 测通路（`tests/thinking.test.ts`），真实页面校准选择器（同 M3 策略）。
- 与 Claude「默认按 `.standard-markdown` 排除思考」是一体两面：默认排除、开启时按 `excludeSelector` 在其外单独抽回。
- `excludeSelector` 防重复：抽思考时若容器 `matches/querySelector` 到答案选择器则跳过，避免答案被当思考重复导出。

## 验证
- `tests/thinking.test.ts`(6)：includeThinking 开/关、思考置于答案前、不重复答案、MD/TXT/JSON 序列化。`npm test` 95 项 + build 通过。
- 相关：[[m3-claude-gemini-adapters]]（选择器策略 + Claude 思考排除坑）、[[m8-settings]]（设置穿参）、[[m1-conversation-model]]（ThinkingBlock）。
