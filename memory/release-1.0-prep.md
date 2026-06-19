---
name: release-1.0-prep
description: 1.0 首次上架 Chrome Web Store 的准备；Google Docs 为何暂下线及如何恢复
metadata:
  type: project
---

V1.0.0（2026-06-14）是首次提交 Chrome Web Store 的版本（CLAUDE.md 约定 1.0 保留给首次上架）。dist 打包成 `aichatsnapper-1.0.0.zip`（manifest 在 ZIP 根、正斜杠；用 PowerShell `ZipArchive` 强制正斜杠打的，**别用 `Compress-Archive`**——它写反斜杠会让商店报 manifest missing）。

## ✅ Google Docs 已恢复（1.0.2，2026-06-18）

上架拿到稳定扩展 ID `bnneoiofmanhbcemneehlejkmpfgoeem` 后，已按下方恢复清单全部执行完毕：
- **OAuth 客户端**：在**发布插件的同一 Google 账户**下**新建** Cloud 项目（选项 B，归属干净）→ 启用 Drive API → OAuth 同意屏（External，scope 仅 `…/auth/drive.file`，落在「非敏感范围」，无需重度验证）→ 建「Chrome 扩展」型 OAuth 客户端、Application ID 填该扩展 ID。
- **client_id**：`54996787903-adke323u4mcdbp8jcvjb51gd8rjjghik.apps.googleusercontent.com`（已填进 `src/manifest.ts` 的 `GOOGLE_OAUTH_CLIENT_ID`）。
- 代码：`manifest.ts` 恢复 `oauth2` 块 + `identity` 权限 + `https://www.googleapis.com/*` host；`popup/App.vue` `SHOW_GDOCS=true`。
- 商店材料：`store-listing.md` / `store-assets-brief.md` / `privacy-policy.md`（恢复 §4.2 Google 节、§10 Google API Limited Use 节、identity/googleapis 权限条）——均与 Obsidian **并存**（恢复≠回滚，别删 Obsidian）。
- version → 1.0.2，build 干净、226 tests pass。**注意**：加了 `identity` 是新权限 → 已安装用户更新后会收到一次授权提示；重新打包 ZIP 提交商店审核。
- 短 Summary：1.0.2 已在 11 个 `_locales/*/messages.json` 的 `extDescription` + `package.json.description` + `store-listing.md` 加上 Google Docs（「Notion, Google Docs & Obsidian」），均在 132 字符内。
- **`manifest.ts` 加了 `key` 字段**（商店签名公钥）：把本地解压加载的扩展 ID 钉死成商店 ID `bnneoiofmanhbcemneehlejkmpfgoeem`，否则本地随机 ID 与 OAuth 登记不符 → `getAuthToken` 报 `bad client id`。详见 `docs/pitfalls/07-联网集成.md`。
- 冒烟测试顺序（已与用户对齐）：① 本地解压加载 dist（有 key，ID = 商店 ID）自己当测试用户跑通 OAuth → ② Google Cloud Audience 切 Production → ③ 官网发布更新后的隐私政策页 → ④ 上传 zip + 同步 listing 提审。
- 用户后续计划：1.0.2 上线后做「按需权限重构」（activeTab + optional_host_permissions + 动态注入 content script），软化安装弹窗——现在 15 个站点（含豆包/Kimi 等海外用户不识的中文站）一次性列出会劝退。属独立较大改动，留作 1.0.2 之后。

---

## （历史）Google Docs 首发暂下线的原因与原始恢复清单

**Why**：Google Docs 的 OAuth 需要在 Google Cloud Console 用**稳定扩展 ID** 登记才生效，而扩展 ID 要上架/创建商店条目后才拿得到（鸡生蛋）。若首发就带 `identity`/`oauth2`/`googleapis` 权限但功能点了报错，会形成「权限 ⇄ 露出功能不一致」→ 审核容易被打回。故首发把整条 Google 链路藏掉，使 manifest 权限、商店材料、实际 UI 三者一致。

**How to apply（上架拿到 Item ID 后恢复 Google Docs）**：
1. `src/manifest.ts` 顶部取消注释 `GOOGLE_OAUTH_CLIENT_ID`（在 Google Cloud 用该扩展 ID 建「Chrome 扩展」型 OAuth 客户端、scope 用最小 `drive.file`）；恢复 `oauth2` 块 + `'identity'` 权限 + `'https://www.googleapis.com/*'` host。
2. `src/popup/App.vue`：`SHOW_GDOCS = true`（按钮即恢复；`exportGoogleDocs` 逻辑一直保留未删）。
3. 商店材料恢复 Google 文案：`docs/store-listing.md`（描述/单一用途/权限说明/数据用途）、`docs/store-assets-brief.md`、`docs/privacy-policy.md`（§4.2 Google 节 + identity/googleapis 权限条 + Google API Limited Use 节）。
4. 注意：加 `identity` 是新权限 → 已安装用户会收到一次权限授权提示；且 Google 那边 `drive.file` 可能要单独做 OAuth 同意屏验证。

提交商店步骤与文案见 [[feedback-feature]] 同目录的 `docs/store-listing.md`；品牌页眉/页脚见 [[branding-header-footer]]；版本号每次 +1 见 [[bump-patch-every-change]]。
