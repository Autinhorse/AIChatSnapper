---
name: m15-gdocs
description: M15 Google Docs 一键上传 — chrome.identity OAuth(drive.file) + Drive multipart 上传转 Google 文档
metadata:
  type: project
---

# M15 — Google Docs 一键上传（V0.16，第二个联网功能）

**真·一键 OAuth 直传**（用户拍板：要一键、不要手动过渡引导）。点一下 → 对话变成用户 Drive 里的原生 Google 文档。

## 实现
- `shared/gdocs/client.ts`（SW）：
  - `getAuthToken(interactive)`：`chrome.identity.getAuthToken`，scope **`drive.file`**（最小权限）。client_id 从 `manifest.oauth2.client_id` 读。
  - `uploadDocxAsGoogleDoc(name, docxB64)`：base64→Uint8Array→multipart Blob（metadata `mimeType=application/vnd.google-apps.document` → **上传即转原生 Google 文档**）→ POST `…/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink`。401 清缓存 token 重授权重试一次。
  - `isGoogleConfigured()`：manifest oauth2.client_id 非空。
- offscreen `RENDER_DOCX_B64`：`Packer.toBase64String(doc)` 返回 base64（SW 拿不到离屏 blob URL）。
- SW `EXPORT_GDOCS`：isGoogleConfigured → ensureOffscreen → 渲 docx base64 → uploadDocxAsGoogleDoc → 返回 webViewLink。
- Popup「导出到 Google Docs」：`extractActive()` → `EXPORT_GDOCS` → 状态显示文档链接。删掉了原「手动上传引导」（showDriveGuide/openDrive/guide panel）。
- manifest：`permissions` 加 `identity`、`host_permissions` 加 `googleapis.com`、`oauth2{client_id: GOOGLE_OAUTH_CLIENT_ID(占位), scopes:['…/auth/drive.file']}`。
- 10 语 i18n `gdocs.{exportTo,uploading,uploaded}`。

## 坑（详见 CLAUDE.md §四 Google OAuth 节）
- `getAuthToken` + `drive.file` 最小权限（避开广 drive 的 CASA 评估）；client_id 是 manifest 构建常量（开发者建的 Chrome 扩展型 OAuth 客户端，绑扩展 ID），非运行时用户输入。
- 上传即转 Google 文档靠 metadata `mimeType=google-apps.document`。
- **❌ SW 拿不到离屏 blob URL** → docx 字节走 base64 跨上下文（sendMessage 也不能传 ArrayBuffer）。
- multipart Blob 拼接，二进制作 BlobPart（TS lib 版本差异 `as BlobPart`）。
- 隐私：扩展→用户自己 Drive 直连、不经我方服务器（同 Notion，不破承诺）。

## 用户需做的一次性设置（联调前提）
1. Google Cloud Console 建项目 → OAuth 同意屏（External，加 scope `…/auth/drive.file`，加自己为测试用户）。
2. 建 OAuth 客户端，类型「Chrome 扩展」，填扩展 ID（chrome://extensions 看）。
3. 复制 client_id → 填进 `src/manifest.ts` 的 `GOOGLE_OAUTH_CLIENT_ID` → `npm run build` → 重新加载扩展。

## 边界
- 需上述 OAuth 客户端配置才能用；生产上架要过 OAuth 品牌验证（drive.file 现归【非敏感范围】，验证轻量）。
- 里程碑收口：M15 完成 = M0–M15 P0+P1 全齐（V0.16）。剩 PDF 阿语整形（可选）+ 1.0 收尾。

## ✅ 真实联调通过（1.0.7，2026-06-19，上架后恢复 Google Docs）
- OAuth 端到端跑通：client_id `54996787903-…`（新建于发布插件的同账户）；本地解压测试需 manifest 加商店 `key` 钉死扩展 ID，否则 `getAuthToken` 报 `bad client id`（见 [[release-1.0-prep]] + `docs/pitfalls/07`）。
- **docx→GoogleDoc 转换两条硬限制**（见 `docs/pitfalls/03`）：① 表格内图片会被丢 → 画廊改**内联 ImageRun**（非表格）；② 不认百分比列宽（每列压成 1 字/行）→ 内容表格改 **DXA 绝对列宽 + tblGrid**。两改在 Word/PDF 同样正常。
- 连带修复（同期）：离屏图片/SVG 光栅化加超时防挂死（`docs/pitfalls/03`）；ChatGPT 新图床 `images.openai.com` 补进 `image-hosts`（`docs/pitfalls/01`）；PDF/Word/GDocs 画廊连续多图按行排版。

## 相关
- [[m6-docx]]（复用 docx 渲染，base64 变体）、[[m14-notion]]（同为联网 BYOK/OAuth 云导出）、[[m12-i18n]]（gdocs.* 文案）。
