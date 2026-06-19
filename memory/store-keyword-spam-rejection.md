---
name: store-keyword-spam-rejection
description: Chrome Web Store 因描述/Summary 罗列 10 个平台品牌名判 Keyword Spam 拒审的教训与正解
metadata:
  type: project
---

Chrome Web Store 内审（2026-06，Violation ref「Yellow Argon」，Item ID `bnneoiofmanhbcemneehlejkmpfgoeem`）把扩展描述里**逗号/点分隔的 10 平台品牌名清单**（ChatGPT, Claude, Gemini, DeepSeek, Grok, Perplexity, Doubao, Kimi, Mistral, Qwen）判为 **Keyword Spam（excessive/irrelevant keywords）直接拒上架**。

**Why:** 商店元数据政策对第三方品牌名的密集枚举零容忍，**与「是否真支持这些平台」无关**；且该清单当时在 Single purpose + Summary + bullet 多处重复出现，加重「excessive」判定。这是同一问题第二次被拒（"又一次被拒"）。

**How to apply:**
- 商店**文本元数据**（描述正文 / Single purpose / Summary）一律泛指「**10 大主流 AI 平台 / 10 major AI chat platforms**」，**绝不逐个点名**。
- 完整支持列表的发现性靠**截图**承载（Screenshot 2 logo 墙 + 名字副标题）——关键词堆砌规则**不管截图图片里渲染的文字**。
- Summary 取自扩展 manifest `description`（经 `public/_locales/<lang>/messages.json` 的 `extDescription` + `package.json.description` 本地化）→ 改源头并 `npm run build`，**不在后台手打**。改了全部 11 语 + package.json。
- 隐私政策（`docs/privacy-policy.md`）里出现品牌名**无需改**——那是数据流/功能语境，不属被判的 item description。

修复落地：commit `a2b9843`（version 1.0.1）。详细避坑根因见 [[release-1.0-prep]] 相关与 `docs/pitfalls/07-联网集成.md` 的 ❌ 条目；版本 bump 规则见 [[bump-patch-every-change]]。
