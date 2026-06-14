---
name: release-1.0-prep
description: 1.0 首次上架 Chrome Web Store 的准备；Google Docs 为何暂下线及如何恢复
metadata:
  type: project
---

V1.0.0（2026-06-14）是首次提交 Chrome Web Store 的版本（CLAUDE.md 约定 1.0 保留给首次上架）。dist 打包成 `aichatsnapper-1.0.0.zip`（manifest 在 ZIP 根、正斜杠；用 PowerShell `ZipArchive` 强制正斜杠打的，**别用 `Compress-Archive`**——它写反斜杠会让商店报 manifest missing）。

**Google Docs 首发【暂下线】**（重要：下个会话看到隐藏的 Google Docs 按钮/被注释的 oauth2 不要当成 bug 去"修复"）：

**Why**：Google Docs 的 OAuth 需要在 Google Cloud Console 用**稳定扩展 ID** 登记才生效，而扩展 ID 要上架/创建商店条目后才拿得到（鸡生蛋）。若首发就带 `identity`/`oauth2`/`googleapis` 权限但功能点了报错，会形成「权限 ⇄ 露出功能不一致」→ 审核容易被打回。故首发把整条 Google 链路藏掉，使 manifest 权限、商店材料、实际 UI 三者一致。

**How to apply（上架拿到 Item ID 后恢复 Google Docs）**：
1. `src/manifest.ts` 顶部取消注释 `GOOGLE_OAUTH_CLIENT_ID`（在 Google Cloud 用该扩展 ID 建「Chrome 扩展」型 OAuth 客户端、scope 用最小 `drive.file`）；恢复 `oauth2` 块 + `'identity'` 权限 + `'https://www.googleapis.com/*'` host。
2. `src/popup/App.vue`：`SHOW_GDOCS = true`（按钮即恢复；`exportGoogleDocs` 逻辑一直保留未删）。
3. 商店材料恢复 Google 文案：`docs/store-listing.md`（描述/单一用途/权限说明/数据用途）、`docs/store-assets-brief.md`、`docs/privacy-policy.md`（§4.2 Google 节 + identity/googleapis 权限条 + Google API Limited Use 节）。
4. 注意：加 `identity` 是新权限 → 已安装用户会收到一次权限授权提示；且 Google 那边 `drive.file` 可能要单独做 OAuth 同意屏验证。

提交商店步骤与文案见 [[feedback-feature]] 同目录的 `docs/store-listing.md`；品牌页眉/页脚见 [[branding-header-footer]]；版本号每次 +1 见 [[bump-patch-every-change]]。
