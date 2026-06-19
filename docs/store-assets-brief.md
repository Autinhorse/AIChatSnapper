# Chrome Web Store — Visual Assets Brief (AI Chat Snapper)

All store images are **shared across every locale** (the store has no per-language image slots),
so **all caption text is English / language-neutral**. Localize the *text listing* instead, not the images.

## What to actually produce

| Asset | Size | Required? | Count |
|---|---|---|---|
| Screenshots | **1280×800** PNG | ✅ yes (min 1) | **5** |
| Small promo tile | **440×280** PNG | recommended | 1 |
| Marquee promo tile | **1400×560** PNG | optional (featured placements) | 1 |
| ~~Large promo tile 920×680~~ | — | ❌ **deprecated — no upload slot exists. Do not make.** | — |

## Global design system (keep all 5 screenshots consistent)

- **Canvas:** 1280×800. Keep all text inside a ~64px safe margin (store crops/rounds corners).
- **Caption:** one short headline per image, **≤7 words**, big enough to read as a thumbnail. Optional one-line subhead.
- **Brand:** consistent background (soft gradient or solid brand color), the AI Chat Snapper icon small in a corner, one accent color throughout.
- **Product:** show the *real* UI / real exported output — not lorem ipsum. Source material already exists in the repo root (`生成办公室风格-*.pdf`, `质能方程*.pdf/.docx`, platform `.html` captures, etc.).
- **Post-processing is expected:** these are designed marketing frames (Figma/PS), not raw screenshots. Compositing multiple captures into one frame is fine and encouraged (see #2 and #5).

---

## Screenshot 1 — HERO: the vector PDF killer feature

- **Headline:** "A real vector PDF — selectable, searchable. Not a screenshot."
- **Compose:** a polished exported PDF page front-and-center showing **selectable text + syntax-highlighted code + a rendered formula + a table**. Overlay a small cursor selecting a line of text (proves it's real text, not an image). Faint source chat behind it.
- **Source:** `质能方程与公式-*.pdf` (formula) or `生成办公室风格-*.pdf` (rich content).
- **Why first:** PDF is the differentiator; first screenshot drives installs.

## Screenshot 2 — ONE TOOL, 10 PLATFORMS

> ⚠️ **This screenshot is the ONLY place the 10 platform names are allowed to appear.** The text *listing* (description / single purpose) must stay generic ("10 major AI chat platforms") — a comma/dot-separated brand-name list in the description got the item rejected for Keyword Spam (2026-06). Keyword-spam rules apply to text metadata, NOT to names rendered inside a screenshot image, so the logo wall + name subhead below is the correct discoverability channel. Do not move these names back into the listing copy.

- **Headline:** "10 AI platforms. One exporter."
- **Subhead (optional):** "ChatGPT · Claude · Gemini · DeepSeek · Grok · Perplexity · Doubao · Kimi · Mistral · Qwen"
- **Compose:** a clean logo wall / grid of the 10 platform logos, with the extension popup in the center or lower-right. This is a **composite**, not a single capture.

## Screenshot 3 — EVERY FORMAT YOU NEED

- **Headline:** "Your chat, your format."
- **Subhead:** "PDF · Word · Markdown · Image · JSON"
- **Compose:** a fan / row of output thumbnails — PDF page, .docx in Word, a Markdown snippet, the long share-image, a JSON block. Use real outputs from the repo root.

## Screenshot 4 — SELECTIVE EXPORT + PREVIEW & EDIT

- **Headline:** "Pick exactly what to export."
- **Subhead:** "Preview & edit the title, preface and filename before saving."
- **Compose:** a real chat page with the on-page **checkboxes** ticked (Shift-range selection), plus the export **preview/edit** dialog beside it. Show control, not clutter.

## Screenshot 5 — PRIVATE + MULTILINGUAL (the "N-in-one" composite you asked about)

- **Headline:** "Private by design. Speaks your language."
- **Subhead:** "100% on-device · zero upload · 10 languages + full RTL"
- **Compose:** tile the **same popup/settings panel in 3–4 languages** (e.g. English / 简体中文 / 日本語 / العربية) in a 2×2 grid — the Arabic tile proves RTL. Add a small privacy lock badge "Runs on your device · Nothing uploaded".
- **Note:** this single frame is how you advertise i18n *without* needing localized screenshots — the languages are shown as product UI, while the caption stays English.

> **Optional swap:** if you'd rather headline the integrations (Notion / Google Docs / Obsidian) than i18n, make that #5 instead — "Send it where you work: Notion · Google Docs · Obsidian" with the three destination logos + the export-to menu. You only get 5 slots; pick the 5 strongest.

---

## Small promo tile (440×280)

- Tiny canvas → **almost no body text**. Just: the **icon + product name "AI Chat Snapper" + a 3-word tagline** ("Export AI chats. Privately.").
- Brand background, high contrast, legible at small size. This shows in search/category lists.

## Marquee promo tile (1400×560) — optional

- Wide banner. Left: headline "Export your AI chats — beautifully, privately." + icon/wordmark. Right: a hero PDF/output visual. Lots of breathing room; this is only shown if you're featured.
