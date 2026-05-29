# M0 — 脚手架与三层骨架（V0.1）

## 技术栈定档
Vite 6.4 + `@crxjs/vite-plugin` 2.4（**已 stable，非 beta**）+ Vue 3.5 + `@tailwindcss/vite` v4 + TypeScript 严格模式。Node 24 / npm 11。

## 关键点
- `src/manifest.ts` 用 `defineManifest`，`version`/`description` 从 `package.json` 取（tsconfig 开 `resolveJsonModule`）。`vite.config.ts` 里 `crx({ manifest })`。
- 权限：`activeTab + scripting + downloads + storage`（与旧项目同款极简起步）。content_scripts 匹配 chatgpt.com / chat.openai.com / claude.ai / gemini.google.com。
- @crxjs 自动为跨文件共享 chunk 生成 `web_accessible_resources`，无需手写。
- tsconfig 单文件覆盖 src + vite.config，`types: [chrome, node, vite/client]`，`verbatimModuleSyntax: true`（类型导入须 `import type` 或内联 `type`）。`node:url` 需 `@types/node`。
- `*.vue` 模块声明放 `src/vite-env.d.ts`。

## 坑
- **判别联合 switch 的 default 分支**：穷尽所有 case 后 `msg` 被收窄为 `never`，读 `msg.type` 报 TS2339。解法：default 里 `(msg as { type?: unknown }).type`。
- 构建脚本 `vue-tsc --noEmit && vite build`，类型检查与打包分离。

## 已知边界
- 尚无 icons（manifest 未声明，构建不报错）；真实 logo 待后续里程碑补。
