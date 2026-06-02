---
name: obsidian-integration
description: Obsidian 导出（V0.17）— obsidian://new URI 本地建笔记、零 OAuth/联网；长对话走剪贴板模式(clipboard=true)直接进库，再不行才降级 .md
metadata:
  type: project
---

# Obsidian 导出（V0.17，第三个云/笔记集成目标）

最贴合「本地优先、隐私」定位的集成——用 `obsidian://new` 自定义协议在用户本地 Obsidian 里直接创建笔记。**零 OAuth、零联网、零第三方插件、零额外权限**（仅触发协议跳转）。

## 实现
- `shared/obsidian.ts`（纯函数，可测）：
  - `buildObsidianUri({vault?, name, content})` → `obsidian://new?vault=&name=&content=`（URLSearchParams 标准编码；vault 空则省略 → Obsidian 用最后打开的仓库）。
  - `OBSIDIAN_URI_MAX = 8000`、`obsidianUriFits(uri)`：自定义协议经 OS 命令行传递有长度上限（Windows ~8191）。
- Popup `exportObsidian()`：抽取 → `serialize(conv,'markdown')` → `buildObsidianUri` → 三档：
  - fits：`chrome.tabs.create({url: uri})` 触发协议、Obsidian 建笔记 → `window.close()`。
  - 不 fits → **剪贴板模式（V0.17.13 新增）**：`navigator.clipboard.writeText(md)` + `obsidian://new?clipboard=true`（不带 content）→ Obsidian 从系统剪贴板取正文，**绕过 URL 长度墙、长对话也直接进库**；提示 `obsidian.createdFromClipboard`。
  - 剪贴板写入失败（手势失效/权限）→ 才最终降级 `EXPORT markdown`（下载 .md）+ `obsidian.savedAsFile`。
  - 按钮始终显示（零配置）。
  - **背景**：原来「不 fits 就下载 .md」UX 差（用户实测长对话没自动进 Obsidian、只下到 Downloads 要手动拖进库）。`obsidian://new?clipboard=true` 是 Obsidian 官方 URI 功能（从剪贴板取正文），解决长度墙。代价：会覆盖用户当前剪贴板（已在文案说明）。Popup 内 `clipboard.writeText` 无需额外权限（同反馈功能，聚焦 popup + 手势即可）。
- `Settings.obsidianVault: string`（顶层、可选，浅合并即可）；Options 加 vault 输入框。
- 10 语 i18n `obsidian.{exportTo,created,savedAsFile,vaultLabel,vaultHint}`。
- `tests/obsidian.test.ts`(5)：URI 构造、vault 可选、编码、长度 fits、CJK 膨胀触发降级。

## 关键决策 / 边界
- **为何 obsidian:// 而非 Local REST API**：URI 零门槛（不需用户装社区插件 + 配 API key + 处理自签名 HTTPS 证书 + host 权限）。代价是长度上限。
- **CJK 长对话几乎都超 content 长度墙**：中文每字 encode 成 9 字符（%XX%XX%XX）→ ~900 字即超 8000。**V0.17.13 起**这类走**剪贴板模式**（仍直接进库），不再下载 .md；只有剪贴板写入失败才下载。短/英文对话仍走 content 直达。Local REST API（能指定路径、不覆盖剪贴板）仍可作为 1.x 增强。
- obsidian:// 跳转会开新标签触发协议（可能短暂 about:blank），需 Obsidian 桌面版已装；待真机冒烟。

## 后续（用户决策：其它云目标留后）
- OneDrive / Dropbox（OAuth，同 Google Docs 路径同构）；WebDAV（一个协议覆盖坚果云/Nextcloud/群晖）；Joplin/Logseq（同 Obsidian 思路）。
- 云目标越多越该把上传层抽成共享 core（与 Web Snapper 复用）。

## 相关
- [[m14-notion]]/[[m15-gdocs]]（前两个集成目标）、[[m2-markdown-txt]]（复用 Markdown 序列化）、[[m8-settings]]（设置）。
