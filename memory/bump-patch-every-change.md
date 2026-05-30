---
name: bump-patch-every-change
description: 用户要求每次代码改动都把 patch 版本号 +1，方便看出扩展已更新
metadata:
  type: feedback
---

每次有代码改动，都要把 `package.json` 的 `version` patch 位（最后一位）+1（如 `0.6.6`→`0.6.7`），即使只改一行。然后 `npm run build` 让 `dist/manifest.json` 同步。里程碑级大功能才进 minor 位。

**Why:** 用户在 `chrome://extensions` 重新加载扩展后，靠版本号确认加载的确实是新代码（版本号已打进 manifest + PDF 页脚）。版本号不变就看不出有没有生效。

**How to apply:** 改完代码、commit/构建前先 bump patch 位。约定已写进 CLAUDE.md §五「版本号约定」。
