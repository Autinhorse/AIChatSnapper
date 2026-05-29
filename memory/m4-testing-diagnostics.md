# M4 — 测试基础设施 + 解析失败上报（V0.5）

## 范围偏离（与用户对齐）
- 原计划「Playwright 每日 CI 跑真实平台」**未做**：真实平台需登录态，CI 存三平台凭证脆弱且有安全风险。
- 改为：**vitest + jsdom 脱敏 fixture 回归** + **真实用户失败上报**作线上监控。平台改版的发现靠用户上报匿名诊断。
- Playwright（加载扩展跑本地 fixture 页）留作后续可选增强。

## 测试（vitest + jsdom）
- `vitest.config.ts`：独立于 vite.config（不加载 @crxjs），`environment: jsdom`，`@` alias，`include: tests/**/*.test.ts`。`npm test` = `vitest run`。
- `tests/fixtures.ts`：**脱敏合成** HTML（照三平台真实 DOM 结构手搓、假内容）。**真实页面 HTML 含隐私禁止入库**。
- `tests/adapters.test.ts`：三平台抽取断言——消息数/角色顺序、代码块语言+标签不漏(`^powershell$`/`^python$` 不出现)、sr-only「You said」不漏、空 div 不产 html 块、嵌套列表有序性。
- `tests/serializers.test.ts`：MD 围栏/反引号防撞/嵌套缩进(3空格)/GFM 表格/块公式/引用、TXT 去标记、JSON round-trip。
- jsdom 下滚动退化为一遍采集（fixture 全挂载），等价完整抽取。**滚动逻辑本身仍只能真实页面验证。**
- 测试**不进 `npm run build`**（vue-tsc include 仅 src/），互不干扰。

## 解析失败上报（零后端，本地打包手动发送）
- `content/diagnostics.ts` `collectDiagnostics(platform)`：克隆 `main`||body → 删 script/style/svg/img/媒体 → **文本节点替换为 `·text(N)`**、**剥所有非结构属性**（只留 class/role/dir/aria-expanded/data-*）→ outerHTML，60KB 截断，加 platform/host/ua 头。**隐私红线：绝不含对话正文**。
- 消息协议：`COLLECT_DIAGNOSTICS` → `DiagnosticsResponse{platform, snippet}`。
- Popup：抽取为空 / 抽取错误 → `canDiagnose=true` → 显示「复制诊断信息（已匿名）」按钮 → `navigator.clipboard.writeText`，失败降级 Blob 下载。

## CI
- `.github/workflows/ci.yml`：push（所有分支）/ PR → setup-node 22 + `npm ci` + `npm run build` + `npm test`。
- 仓库 origin = github.com/Autinhorse/AIChatSnapper（M4 时首次 push，原空仓）。本地分支 `m0-scaffold` 重命名为 `main` 后推送（origin 原本无任何提交）。
