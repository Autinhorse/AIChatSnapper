---
name: session-2026-06-progress
description: 进度快照（2026-06-07）— 当前 V0.19.17、10 平台、近期主攻图片/权限/平台域名导出修复；Kimi「放大图标」真凶已修（表格工具栏图标 SVG + i18n 文字泄漏）
metadata:
  type: project
---

# 进度快照（截至 2026-06-07）

## 当前状态
- **版本 V0.19.17**，工作区改动待 commit（下条已说明）。
- **测试 210 项全过**，`npm run build` 绿。
- **所有 P0+P1 里程碑（M0–M15）完成**；近期主攻用户真机实测出的导出质量问题（图片/权限/平台域名）。

## 本轮（2026-06-07）做的事 —— Kimi「放大到很大的图标」真凶定位+修复（0.19.17，待 commit）
- **定性手段**：用户已提供 0.19.16 导出 PDF + 新存 HTML。`fitz` 抽 PDF 嵌入图＝**0 张栅格图**（推翻「内联了小图被放大」假设）；渲染 PDF 页见**整页 `>` 箭头＝矢量 SVG**；jsdom 跑当前适配器 dump 块 → 每个 table 前后夹 2 个 svg 块（971/872）+ `segment.table`/`common.copy` 文字段。
- **真凶＝表格工具栏 UI 噪音**（非图片问题）：Kimi 表格带 `header.table-actions`（`.table-title`「segment.table」未译 i18n key + 下载/复制图标 `<svg width=16 viewBox="0 0 1024 1024">` + 「common.copy」），**全在 `.markdown` 内**被 `bodyBlocks` 当正文抽。
- **两修**：①**walker 治本**（`dom-to-blocks svgContentBlock`）：显式 `width`&`height` 都给出且都 <48 → 判图标跳过（不管 viewBox 多大）。根因＝**viewBox 坐标系大 ≠ 渲染大**，iconify/Material 图标普遍 viewBox 1024/24 却渲 16px。惠及所有平台。②**kimi 适配器** `bodyBlocks(el,'.markdown','.table-actions')` 传 excludeSelector 剥工具栏文字（SVG 守卫管不到文字）。
- 回归：`tests/svg-export.test.ts`（图标 viewBox=1024 跳过）+ `tests/kimi-tool-image.test.ts`（table-actions 剥离）。详见 `docs/pitfalls/01` 顶部 ❌❌ 条目、`memory/kimi-adapter.md`。
- **⏳ Kimi 真图能否内联仍待真机确认**：本轮只修了「噪音/放大图标」。Kimi 工具图都是 `loading="lazy"`、图床 `*.moonshot.cn` 已在白名单——抽取已干净（img 块在），但 live 懒加载图字节能否取到需真机看 SW `图片内联:X/Y`（同源像素读/跨域 fetch）。导出前从头滚到尾让图都显示更稳。

## 本轮（2026-06-05→06）做的事（都已 commit+push）
- **图床权限加预说明弹框（0.19.10）**：弹 Chrome「读取并更改…」前先弹自己的解释框（为何要权限、拒绝只影响图片不影响文本，「允许并继续/跳过图片」）。promise 化弹框、保住手势在「继续」点击内调 `chrome.permissions.request()`。文案 10 语补齐（`popup.imagePerm*`）。popup 4 个导出入口接入（preview 页由 previewAll 覆盖、无需另加）。
- **跨域图也先读 `<img>` 像素（0.19.11→.12）**：`inline-images`/`FETCH_IMAGES` 原只同源图委托 content 读像素、跨域直接 SW fetch；改为**所有显示中的图都先委托 content 读 `<img>` 像素**（CORS 干净的跨域图免 fetch/免权限），跨域读像素失败才退 SW fetch。
- **Perplexity S3 生成图＝硬边界（0.19.12，认定不修）**：详见下方「已知边界」与 `docs/pitfalls/01`。
- **千问新主域 qianwen.com（0.19.14）**：阿里把消费版「千问」迁到 `qianwen.com`（旧 tongyi.com/chat.qwen.ai 仍在、**三域同前端**）→ 补 detect + manifest matches + host_permissions 三处，选择器复用。
- **千问生成图回答两类噪音（0.19.14+0.19.15）**：① 图片悬浮操作菜单「添加到对话/下载」（`popMenuItem`，非 `<button>`）→ `bodyBlocks` 加 `excludeSelector` 在 qwen 适配器剥 `[class*=popMenuItem]`；② **SSR hydration JSON**（`<div style="display:none"><script type="application/json">{…resource_infos…}</script>`）→ **walker 通用修复**：`inlineToText` 跳 `script/style/noscript/template` + `pushBlock` 跳内联 `display:none` 元素。MD 89KB→2.8KB。回归 `tests/qwen-menu-noise.test.ts`。
- **Kimi 工具结果图/附件图抽取（0.19.16）**：见下「⏳ 未完成」。

## ✅ 已解（原「明天首先继续：Kimi 放大图标」）→ 详见上「本轮（2026-06-07）」
- 真凶**不是**图片懒加载，而是**表格工具栏装饰 SVG 图标被误抽成内容矢量 + i18n 文字泄漏**（0.19.17 已修）。
- **唯一仍待真机的小尾巴**：Kimi 真图（工具结果图，`loading="lazy"`、`*.moonshot.cn` 白名单内）字节能否内联——抽取已干净（img 块在），需真机看 SW `图片内联:X/Y`。若仍取不到再考虑给 Kimi 接图就绪轮询（`shared.ts` 已有 `IMG_SETTLE_*`）/核对同源像素读。导出前从头滚到尾让图都显示更稳。
- **排查口诀（本轮新增）**：「导出有怪东西/放大图标」先 **`fitz` 抽真机 PDF 嵌入图**（=0 即非栅格图问题）+ 渲染页面亲眼看 + **jsdom 跑当前适配器 dump 块类型**。原口诀仍适用：`图片块数`→`DOM<img> 数`/`图片内联 X/Y`；`HTTP 403`＝服务器拒，`Failed to fetch`＝CORS/权限；content 日志在**页面控制台**、SW 在 **SW 控制台**。

## 本轮（2026-06-03→04）核心成果（都已 commit+push，详见下方各节）
- **图片导出彻底打通**：docx 真内嵌；ChatGPT 同源签名图改「读 `<img>` 像素」绕 Cloudflare/CORS；用户上传图；Gemini 生成图（button 救图 + blob + 多轮沉淀 + **messageKey 去碰撞**，连环 4 坑）；Perplexity 生成图（.prose 外远端媒体面板 + S3 图床）；公共图床两段式凭据。
- **内联 SVG 矢量导出**（PDF 矢量 / Word 光栅 / MD 留源）；**厘清硬边界**：Gemini svg-code-block / Claude artifact 都是跨域沙箱 iframe，矢量路线读不到（不做截图旁路，保持矢量纯净）。
- **Mistral**：多 markdown 段全取拼接 + **ARIA 网格表格**（div role=table）识别重建。
- **全平台适配器统一 `bodyBlocks`**（防一条回复被拆成多容器时丢内容）。
- **图床改 `optional_host_permissions` 按需申请**（安装权限 28→15，随平台增长不再加重）。
- **关键排查教训沉淀进 CLAUDE.md**：抽取 vs 取字节是两环；保存的网页会改写 iframe src 误导同源判断（只能真机验证 contentDocument）；「N 个里只出 1 个」先查去重 key 碰撞；生成图/媒体常在文本容器之外。

## 本轮（2026-06-02→03）做的事（都已 commit+push）
- **文档瘦身**：历史进度/里程碑详情/产品功能表从 CLAUDE.md 析出到 **`DEV-HISTORY.md`**（91KB→48KB）；CLAUDE.md 只留定位/技术栈/架构/避坑/决策/速查表。
- **manifest 描述多语言**：`public/_locales/<lang>/messages.json` 覆盖 11 语（含 zh_CN/zh_TW）+ `__MSG_extDescription__` + `default_locale`（Chrome 原生 i18n，区别于 UI 的 vue-i18n，跟随**浏览器**语言）。
- **插件图标**：`AIChatSnapper.png`(512) → `scripts/gen-icons.mjs` 生成 16/32/48/128，接 manifest `icons`+`action.default_icon`。
- **PDF emoji 缺字形**：`shared/emoji.ts degradeEmoji` 按字体安全集降级（✅→✓/剔除 astral），接 `doc-definition pdfSafe`。
- **代码块换行丢失**（ChatGPT CodeMirror `<span><br>` 结构）：`dom-to-blocks.ts codeTextOf` 按 `<br>`/块行补 `\n`。
- **代码块等宽字体**：按需下载 **DejaVu Sans Mono**（含框线/弧形/块字形，JetBrains Mono 缺弧形被弃），纯 ASCII 代码用之、含 CJK 仍用 NotoSansSC。
- **长对话 PNG**：按高度切多张（每张 ≤30000px、保 2x 清晰），超 10 张截断提示。
- **Obsidian 长对话**：改 `obsidian://new?clipboard=true` 剪贴板模式（绕 URL 长度墙、直接进库），失败才降级下载。
- **深色 PDF 公式黑字**：`colorizeSvg` 给 MathJax SVG 注入主题文字色。
- **✅ 图片真正嵌入导出（重点，连踩多坑后修好）**：见下。

## 图片嵌入（本轮重点，关键经验）
- **抽取**：ChatGPT 生成图（DALL·E）回合**无 `data-message-author-role` 节点**（纯图回合），图在独立 `<div id="image-…">`（imagegen）里 → 扩选择器 `'[data-message-author-role], [id^="image-"]'` 才能纳入（光改 contentOf 没用，因为节点没被选中）。详见 [[m1-conversation-model]] 思路与 CLAUDE.md §四。
- **取字节**：**只有 SW 的 fetch 能靠 host_permissions 绕 CORS**（content fetch 受页面 origin CORS 限制）→ `background/inline-images.ts` 在 `EXPORT` 入口内联；manifest `host_permissions` 加**各平台页面源**（ChatGPT 生成图是同源 `chatgpt.com/backend-api/...` 签名图）+**跨域图床 CDN** 两类，fetch 带 `credentials:'include'`。
- **体积**：SW 内 `OffscreenCanvas` 降采样（长边>1280→缩、JPEG q0.82），每张几百 KB → 几十张全嵌、PDF 不臃肿（否则上限太小会"少数成功多数退占位"）；单图 15s 超时。
- 下游：PDF `{image,fit}` 嵌入；MD/JSON/预览天然支持 data URL；**docx 真内嵌**（V0.17.19，见下）。

## docx 图片内嵌（V0.17.19，2026-06-03 续）
- 套路同块公式 PNG：`buildDocx` 纯函数，offscreen `buildImageMap` 预解析 data URL → `Map<src,DocxImage>`，经 `Renderers` 注入同步查表 `renderImage`；`case 'image'` 出 `ImageRun` 居中 + alt caption，查表 null 退文本占位。
- `shared/docx/image-data.ts`（offscreen 专用，动态 import）：`Image` 量自然尺寸→缩到 `MAX_W=600px`；jpg/png/gif/bmp+base64 **直接复用原字节**（保紧凑），webp/未知 **canvas 重编码 PNG**。
- `renderDocx`+`renderDocxB64`(Gdocs) 都建 math+image map；`EXPORT_GDOCS` 补了 `inlineImages`。

## 图片取字节混合架构（V0.17.20→.23，连环修，关键）
- **现象**：ChatGPT 生成图/上传图导出全退链接占位（PDF/Word 都没图）。**根因连环**：
  1. 这些图是 `chatgpt.com/backend-api/estuary/content?sig=` **同源签名图**。SW fetch `include` 被 Cloudflare 挂死（AbortError 15s）、`omit` 403——SW 缺 Referer/sec-fetch 头。
  2. 改委托 content script 取——但 `fetch()` 仍只成 1/17：`fetch` 的 `Sec-Fetch-Dest: empty` ≠ `<img>` 的 `image`，服务器 403。
  3. **正解**：`<img>` 已在页面解码 → content script **绘 canvas 读像素**（`imageElementToDataUrl`），同源不污染，绕开 fetch。
- **架构**（`inline-images.ts` 按 URL 是否与页面同源分流）：同源图→委托 content script（先读 `<img>` 像素、找不到元素才同源 fetch）；跨域 CDN 图→SW fetch（host_permissions + 两段式凭据 include→omit）。SW 经 `resolvePlatformTab(sender)` 拿平台 tabId。
- 新增 `shared/image-fetch.ts`（共用：sniffMime 魔术字节判图 + shrink 降采样 + fetchImageAsDataUrl + imageElementToDataUrl）；`messages.ts` 加 `FETCH_IMAGES`/`IMAGES_FETCHED`。
- 公共图床（flagcdn 等）：两段式凭据 omit 免白名单（CORS `*` + 凭据是违例，omit 才取得到）。
- **排查口诀**：图退链接=src 仍 http 没内联；content 日志在**页面控制台**不在 SW；同源签名图别 fetch、读 `<img>` 像素最稳。

## 内联 SVG 矢量图导出（V0.18.0）
- Claude 等只能输出矢量图形（正文里直接画的 `<svg>`）；新增 `SvgBlock`，全链路支持。
- 抽取 `dom-to-blocks svgContentBlock`：walker 原跳过所有 svg → 改「内容图保留(viewBox/尺寸≥48 或形状≥4)、图标跳过」；清洗 script/foreignObject/on* + 补 xmlns。
- PDF：pdfmake 原生 `{svg,fit}` 真矢量。Word：offscreen `svgToPng` 光栅化 PNG 经 renderSvg 注入。MD/预览留源；TXT/Notion 占位。
- 坑：剥事件处理器要含根 `<svg>`（querySelectorAll('*') 不含根）；svgToPng 写尺寸前先剥原 width/height 防重复属性 XML 解析失败。
- **❌ iframe SVG：V0.18.1 误判「同源可抽」，V0.18.2 真机推翻**：Gemini `<svg-code-block>` 把 SVG 渲进沙箱 iframe。保存网页把 src 改写成相对 `shim.html`（误导成同源），但**真机诊断**显示 live src 是 `https://<随机沙箱子域>`=**跨域**，`contentDocument` 为 null 读不到。
- **Gemini svg-code-block ＝ Claude artifact 同一类硬边界**：AI 渲染的图都在跨域随机沙箱 iframe，矢量/DOM 拿不到（源也在 iframe/JS 内存）。`pushIframeSvg` 保留 best-effort 读同源、跨域静默跳过。
- **教训**：①保存的网页会改写 iframe src 成相对路径 → 据此判同源必错，只能真机 contentDocument 验证；②`allow-same-origin` ≠ 与父同源（仅不 opaque），src 跨域仍读不到。
- **能矢量导的只有「正文直接内联的块级 `<svg>`」**（主文档）；iframe 渲染的（Gemini/Claude 图）只能截图=栅格（opt-in 旁路，未做）。
- 测试 197 全过（+svg-export 9）。⚠ 正文内联 SVG 的真实 fixture 暂无、需真机验证。

## 图床改 optional_host_permissions 按需申请（V0.19.0）
- 动机：图床白名单随平台增长（后续加国内 5 个生图模型）→ 全塞 host_permissions 安装时权限列表越来越长、商店观感重；用户提出改 optional。
- 拆分：安装时 host_permissions 只剩 15（2 API + 13 平台页面源，content script/联网必需）；**13 个跨域图床 CDN 挪到 optional_host_permissions**。
- 映射 `shared/image-hosts.ts`（IMAGE_HOSTS 平台→host、ALL_IMAGE_HOSTS 并集给 manifest）；运行时 `shared/permissions.ts ensureImageHostAccess(platform)`（chrome.permissions.contains/request，仅扩展页面可调）。
- 接入：popup exportAll/previewAll/exportGoogleDocs/startSelection + preview 导出，**长抽取前、用户手势内**申请（按当前平台只申请该平台图床，提示短）。拒绝→图退占位、不阻断。
- 坑：①chrome.permissions content script 调不了 → 选择性导出在 popup「选择导出」入口预申请；②request 须手势内、长 await 前（平台从 tab.url/conversation.platform 直接得，不必先抽取）。

## Perplexity 生成图补抓（V0.18.8）
- 现象：Perplexity 生成的图导出无图。真实 HTML：助手消息选择器是 `.prose`（纯文本容器），但生成图在 `.prose` 之外、**DOM 树隔很远（共同祖先在 13 层之上）**的独立媒体面板，类名全 Tailwind 无稳定锚点 → `domToBlocks(.prose)` 够不到。
- 修复（`perplexity.ts appendGeneratedImages`）：从 `.prose` 向上找【第一个含「.prose 外内容图」的祖先】当回合容器（实测命中第 13 层 `div.flex.flex-col`），扫其内容图补抓；**守卫「该祖先只含本条 .prose」防跨回合误抓**；过滤 blur 背景副本/alt=Attachment 附件缩略/avatar 头像。真实 HTML 端到端验证：办公室插画抽出。
- 同类模式第 4 例：**生成图/媒体在文本容器之外**（ChatGPT imagegen 无 role 节点、Gemini single-image、Perplexity 媒体面板）——选择器/contentOf 都要额外扫文本容器外的图。
- **续（V0.18.9）：抽到图后 SW 取字节被 CORS 拦** —— Perplexity 生成图在 `user-gen-media-assets.s3.amazonaws.com`（Seedream，S3 签名 URL，无任何 CORS 头）→ 不在白名单时 SW fetch 被拦（连 omit 都救不了，S3 无 ACAO）。修：manifest `host_permissions` 加该 S3 域。教训：①抽取与取字节是两环，抽到了 ≠ 能取字节；②S3 签名图无 CORS 头，必须 host_permissions（omit 两段式只救「ACAO:* 的公共图床」，救不了「无 ACAO 的 S3」）。

## Mistral 多 markdown 段助手回复（V0.18.5）
- 一条 Mistral 助手回复被拆成多个 `markdown-container-style` 段（引言一段、表格/数据另一段，各自独立 select-none wrapper）→ 适配器 `querySelector` 单数只取首段 → 表格及之后内容全丢（用户实测 GDP 对比表后信息消失）。
- 修复：`mistral.ts` 全取所有顶层 `[class*=markdown]` 段（过滤嵌套）flatMap domToBlocks 拼接（同 Claude 多 `.standard-markdown` 处理）。真实 HTML 验证：旧覆盖 55 字 → 新 791/817 字。
- 通用教训：**一条回复被拆成多个内容容器**是常见模式（Claude/Gemini/Mistral 都中招）；适配器抽助手正文务必用 querySelectorAll 全取拼接，别用 querySelector 单数。

## ARIA 网格表格重建（V0.18.6）
- 续上：Mistral 内容抓到了但**表格散成一行一格**。真实 HTML：Mistral 表格不用 `<table>`，而用 `<div role="table" class="grid">` + `role="columnheader"`×N + `role="cell"`×M，**无 `role="row"`**（CSS grid 按列数自动换行）。walker 不识别 → 每格当独立段落。
- 修复：`dom-to-blocks ariaTableBlock` 识别 `role=table/grid`，有 `role=row` 按行取、否则按列头数把扁平 cells 切行，重建 TableBlock。真实 HTML 端到端验证：GDP 表 `[年份,中国,美国,欧元区,数据来源]`×5 行正确。
- 教训：表格未必是 `<table>`——ARIA 网格（role=table/columnheader/cell）也要识别；无 role=row 时靠列头数切行。

## 全平台适配器统一 bodyBlocks 防多段丢内容（V0.18.7）
- 排查所有 10 平台适配器助手正文抽取：claude（已多段）、perplexity（整体 domToBlocks(el)）本就安全；**chatgpt/gemini/deepseek/grok/doubao/kimi/mistral/qwen 7+1 个原用 `querySelector` 单数取容器**——与 Mistral 出事前同款隐患。
- 抽共享 helper `shared.ts bodyBlocks(el, selector)`：全取所有顶层匹配容器（过滤嵌套）flatMap domToBlocks，零匹配退回 domToBlocks(el)。只有一个容器时与单数等价（安全无回退）。
- 8 个适配器统一替换为 bodyBlocks。预防性改造（多数平台暂无多段 fixture，但模式已被 Claude/Mistral 证实、helper 退化安全）。测试 200 全过、build 绿；各平台真机冒烟时留意。

## ChatGPT 用户上传图抽取（V0.17.22）
- user 回合「纯文本」分支漏掉节点内 `<img>`（上传图在文本外附件容器）→ `chatgpt.ts attachmentImages(node)` 补抓，过滤 <40px 图标/头像 + 同 src 去重 + 仅 http(s)/blob。无 fixture、通用启发式、真机校准。

## Gemini 生成图全链路修复（V0.17.24→.31，连环坑）
三个独立坑叠加，逐一击破（每个都靠保存的真实 HTML jsdom 验证）：
1. **walker 跳过 button 吞图**（.24）：生成图 `<single-image><button class=image-button><img src="blob:…">`，walker 对 button 整块跳过 → `dom-to-blocks pushContentImages` 在跳过按钮前救出内容图（http/blob/data 非 svg）。
2. **blob: 没放行**（.24）：`inline-images collectImageBlocks` 放行 `blob:`（origin=页面源→content script 读 `<img>` 像素，同源不污染 canvas）。
3. **懒加载大图就绪慢**（.29）：`shared.ts` 多轮沉淀 SETTLE_ROUNDS×SETTLE_MS 逐轮重抽补图（仅真实可滚动页；jsdom 跳过免拖垮测试）；更新判据加「图数变多」。
4. **❗ messageKey 碰撞（真凶，.30）**：8 个图回合 model-response 全无 id、可见文本都是「Gemini said」(len=11) → 内容指纹 `assistant:11:Gemini said` 全同 → 去重 Map 塌成 1 条、只出 1 图。修：`messageKey` 无 id 时附 WeakMap 元素身份标记（不污染 DOM）去碰撞。
- Gemini adapter 另加 `generatedImages(el)` 扫 `single-image img` 补抓（不依赖 .markdown 嵌套）。
- 测试 188 全过（docx +3、用户上传图 +2、button 图 +3、gemini 图 +2），build 绿。用户实测 Word/PDF 8 图全嵌。
- **排查教训**：「N 个里只出 1 个」第一反应应查**去重 key 碰撞**，别先怀疑加载/抽取——本坑前两版误判方向白做两版。纯媒体/低文本回合内容指纹必碰撞，须元素身份兜底。

## ⚠️ 本轮事故 + 已加防线
- 一次 `git add -A` 误把**真实对话导出 .md** 提交并 push（隐私红线）→ 已 amend+force-push 清除，并在 `.gitignore` 加 `/*.md`（白名单放行 CLAUDE.md/DEV-HISTORY.md/dev-ref.md）。**教训：commit 前必查暂存区无对话/导出文件，`git add -A` 要警惕。**

## 待办（明天/后续，按优先级）

### 本轮收尾·待真机验证（明天先确认这些）
- **0.19.0 optional 权限**：导带图对话首次应弹一次「该平台图床」提示 → 允许后图正常嵌；拒绝则图退占位不阻断。各平台跑一遍。
- **Perplexity 生成图**：`appendGeneratedImages` 是基于单轮 fixture 的「向上 13 层找回合容器 + 单 .prose 守卫」启发式，**多轮对话需真机验证**不漏抓/不跨回合误抓。
- **内联 SVG 矢量导出**：暂无「正文直接内联块级 `<svg>`」的真实 fixture，需真机验证（Gemini svg-code-block/Claude artifact 是 iframe 硬边界、不算）。
- **全平台 bodyBlocks 改造**：预防性，多数平台无多段 fixture；冒烟时留意有无回归。

### 加国内 5 个生图模型（用户提到的后续）
- 只需在 `shared/image-hosts.ts` 的 `IMAGE_HOSTS` 加该平台→图床 host 映射一行（optional 权限自动覆盖、安装权限不变）。若生成图在文本容器外，参考 Gemini/Perplexity 的「容器外补抓」。

### A. → 1.0 收尾（主线，同上一快照）
1. 全功能真机回归冒烟（10 平台 × 各格式，清「待冒烟」标记）。
2. 500+ 轮长对话压测复测（M5 门槛）。
3. 官网上线 + 隐私页 URL 挂载 + 共享 `/feedback` 页。
4. 隐私 URL 填商店 + OAuth 同意屏；OAuth 转生产。
5. 商店截图素材。
6. 升 **1.0.0** 上架。
- ⚠️ 占位待填：`manifest` 的 `GOOGLE_OAUTH_CLIENT_ID`、官网 `/feedback` URL。

### B. 图片功能的已知边界（按需再修）
- ~~docx 图片仍是占位~~ → **已内嵌（V0.17.19）**。
- ~~用户上传图未补抓~~ → **已抽取内嵌（V0.17.22）**；仅 ChatGPT，`background-image` 形式未抓。
- **ChatGPT 虚拟滚动卸载的 `<img>`**：导出时若已滚出视口卸载 → 读不到像素、退回 fetch（可能失败）。导出前滚一遍更稳；彻底解需抽取滚动时就读像素（改动大，留后）。
- **ChatGPT imagegen/上传图 + Gemini 生成图 + Perplexity 生成图已适配**；其它平台（Grok/豆包/Kimi 等）生成图/插图结构未验证，可能各需「容器外补抓」。
- 跨域图片白名单是定向的——白名单（现 optional）外**无 CORS** 图床取不到（退占位）；CORS 友好公共图床用 omit 免白名单。
- **Perplexity S3 生成图＝硬边界（V0.19.12 认定）**：`user-gen-media-assets.s3.amazonaws.com` 的 SigV2 预签名图，跨域 + 非 crossorigin（像素读 canvas 污染）+ Referer 防盗链（SW fetch 403），三重叠加无解。唯一杠杆 `declarativeNetRequest` 注 Referer 与用户商议后**不做**（单图单平台不值得加权限）。详见 `docs/pitfalls/01-抓取-DOM抽取.md`。**本轮普惠改进**：跨域图也先委托 content 读 `<img>` 像素（CORS 干净的跨域图免 fetch/免权限）。
- **iframe 渲染的 AI 图是硬边界**：Gemini svg-code-block / Claude artifact 都在跨域随机沙箱 iframe，矢量/DOM 读不到（已给文本占位）。只能矢量导「正文直接内联的 `<svg>`」。截图旁路（栅格）按用户决定**不做**（保持矢量纯净）。

### C. 1.x 增量（不挡 1.0）
- PDF 阿语整形（reshaper+bidi 懒加载）。
- 借鉴 Save-to-Drive：右键菜单导出、导出后「打开/在文件夹显示」。
- 更多云目标：OneDrive/Dropbox/WebDAV、Obsidian Local REST API。
- 豆包/Kimi 公式无 LaTeX 源兜底。
- 更多平台。

### D. 跨插件复用（回 Web Snapper 复盘时）
- 与 Web Snapper（`C:\My_Works\PageCatcher`，同栈）建 shared core。**已确认**：Web Snapper 走整页 `captureVisibleTab` 截屏（栅格、CORS 无关），与本品矢量路线不同，导出器不可互换；可共享的是基础设施 + 截图引擎。

## 关键约定提醒（明天接手别忘）
- 每次代码改动 bump patch 版本 + `npm run build` 同步 dist/manifest。
- **图片/抽取问题排查顺序**：选择器选没选中 → contentOf 抽没抽到 → SW 字节取没取到 → 渲染（本轮卡过第一环）。
- 加平台 checklist 见 [[deepseek-adapter]]；**必须真实 HTML jsdom 验证**（样例 HTML 含真实对话、`/*.html`+`/*.md` 已 gitignore 不入仓）。
- 反馈/上报死守红线：扩展零传输到我方、诊断走剪贴板。
- i18n 加键必须 10 语补齐（`tests/i18n.test.ts` 强制）；manifest 描述另在 `public/_locales/` 11 语。
