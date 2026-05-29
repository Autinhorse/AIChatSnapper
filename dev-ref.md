## 四、 核心特色功能开发特别注意事项 (核心避坑指南)

### 1. 截图与 PDF 导出（FireShot / GoFullPage 替代方案）
* **超链接 PDF 实现**：调用 `chrome.tabs.captureVisibleTab` 获取截屏只是像素图片。如果需要保持 PDF 内超链接可用，后台必须配合提取当前 DOM 中的所有 `<a>` 标签的位置映射（Bounding Client Rect），在生成 PDF 时使用 JS 库（如 `jspdf`）将超链接作为隐式交互层精准叠加在图片上。
* **长截图错位问题**：滚动截屏时，必须使用脚本在动态滚屏前隐藏网页的 `position: fixed` 或 `position: sticky` 元素（如吸顶导航栏、侧边栏广告），待长图拼接完成后再恢复，避免画面重影错位。

### 2. 网页无损单 HTML 打包（SingleFile 核心机制）
* **资产内联转换**：将网页保存为单个 HTML 时，Content Script 必须递归遍历 DOM，将所有的外部图片（`<img>`）、样式表（`<link rel="stylesheet">`）以及字体通过 `fetch` 获取并转换为 **Base64 Data URL** 进行内联替换。
* **沙盒写入限制**：大文件转换时，注意内存溢出。由于 Service Worker 随时可能被挂起，大文件生成过程中应当在 `chrome.storage.local` 记录分块状态。

### 3. 多媒体异步嗅探与录制
* **网络拦截**：使用 `chrome.declarativeNetRequest` 或在 Service Worker 中监听 `chrome.webRequest.onBeforeRequest`（需声明权限），精准捕捉 `.m3u8`、`.mp4`、`.mp3` 等媒体流 URL。
* **YouTube 避坑红线**：若要顺利上架 Chrome Web Store，**在核心过滤逻辑中，必须强制硬编码屏蔽 `*.youtube.com` 的视频下载功能**，一经发现带有相关功能，代码将无法通过商店审核。

### 4. 网页手术刀裁剪与隐私马赛克
* **DOM 安全防护**：在 Content Script 中创建高亮或裁剪遮罩时，为了防止宿主网站的原生 CSS 样式污染插件 UI，必须将插件的 UI 挂载在 **Shadow DOM** 内部。
* **零污染脱敏**：用户打马赛克（模糊化）或裁剪后，单文件 HTML 打包或截图必须基于”修剪后/模糊后”的 DOM 状态进行渲染，严禁将未脱敏的原始 DOM 源码写入本地。

### 5. 页内脱敏编辑器（Shadow DOM 注入，M7 实战避坑）

> ⚠️ 以下均为**已验证会出问题的方案**，禁止再次尝试。

* **❌ 禁用：`skipNextClick` 标志位 / mouseup 后设标再阻止 onClick**
  `mousedown` 事件发生时文字选区已被浏览器清除，mouseup 触发已是 click 流程结束后——标志位来得及设但来不及阻止本次 onClick，存在时序窗口。唯一可靠解法是**把「涂黑元素」和「涂黑文字」分为两个独立工具模式**：文字涂黑模式下 `onClick` 完全不调用 `applyTo`，改为 `mouseup → setTimeout(0) → tryBlackoutSelection()`（等浏览器在下一微任务确定选区后再读取）。

* **❌ 禁用：对已加载跨域图片直接设 `crossOrigin='anonymous'` 再 canvas 读取**
  浏览器缓存里留存的是无 CORS 头的响应版本，重访同 URL 命中缓存 → canvas 仍被污染 → `SecurityError`。**必须** `fetch(url, {mode:'cors', cache:'no-store'}) → .blob() → URL.createObjectURL(blob)` 绕过缓存，才能拿到带 CORS 头的新响应，让 canvas 可读。

* **❌ 禁用：在 `extractContents()` 之后调用 `range.getBoundingClientRect()`**
  `extractContents()` 执行后 range 已 collapsed，`getBoundingClientRect()` 返回零尺寸。必须先取尺寸再提取内容。

* **工具条必须阻止 `mousedown` 默认行为**：`bar.addEventListener('mousedown', e => e.preventDefault())`。缺少此行，点击工具条按钮时 `mousedown` 先于 `click` 触发，浏览器清除页面文字选区，文字涂黑功能失效。

* **注入自包含约束（与 page-agent / page-serializer 相同）**：`setupEditor` 经 `Function.prototype.toString()` 注入，所有辅助函数必须在函数体内定义，严禁引用模块外变量/导入，否则注入后报 ReferenceError。

* **`user-select:none` 覆盖**：CSDN 等中文网站给全局元素设 `user-select:none`，编辑器注入时须同步注入 `<style id=”__pc_sel_override__”>*{user-select:text!important;-webkit-user-select:text!important}</style>`，`teardown` 时删除，否则用户无法拖选文字。

### 6. 区域框选 + 语义化 Markdown（M11 实战避坑）

> ⚠️ 以下均为**已验证会出问题的方案**或关键设计决策，禁止再次走弯路。

* **❌ 禁用：「框选 → 带图 Markdown」用「整区域扁平截图 + 文字」**
  最初实现把整个选区截成一张大图 `![](screenshot)` 叠在 Turndown 文字之上——**图把文字也拍进去了，与直接截 PNG 无异，纯冗余**。正确语义是：**文字即文字**（Turndown 转真 Markdown），**图即网页原本的 `<img>`**（不是截图）。MD 因此**无需截图、连捕获都省**，纯 DOM 提取。纯 canvas/图表（无真实 `<img>`）的区域本就该走 PNG/PDF，不该硬塞进 MD。

* **❌ 禁用：带图 MD 一律 base64 内嵌**
  base64 data-URI 图在 **Obsidian/GitHub 等不可靠渲染**（常不显示）、且让笔记体积暴涨。故提供 `selectionMdImageMode` 设置：`inline`=base64 内嵌（自包含、复制剪贴板，适合 VS Code/Typora）；`file`=真图各存独立文件 + Markdown 相对引用 `![](主干_imgN.ext)`（贴合 Obsidian/笔记库）。真图字节须在**页面上下文** `fetch`（同源 + 带 CORS 跨域，与 M6 序列化器同理；SW 仅有 activeTab，无任意跨域 fetch 权限）；无 CORS 取不到则退回原网址。

* **❌ 禁用：区域捕获前跑整页 `prepareCapture` 预热滚动**
  预热滚动会触发懒加载内容、改变页高/布局，导致用户框选时记下的**矩形（文档坐标）与内容错位**。区域捕获改用轻量 `regionMeasure`（**不预热**，仅量取几何 + 收集 fixed/sticky），逐屏滚动时 `regionHideFixed` 隐藏防吸顶栏重影，首帧保留。这是与整页捕获的**关键差异**。

* **剪贴板写入的手势窗口**：`navigator.clipboard.writeText` 需用户手势（transient activation）。框选「复制 MD」的写入发生在 SW 异步取图/提取**之后**，手势可能已过期 → `NotAllowedError`。对策：`copyToClipboard` 先试 async API，失败降级 `execCommand('copy')`，仍失败则由 SW **降级下载 .md**。实测页面聚焦时多数可成功，但降级路径必须保留。

* **同一次导出多文件须共用文件名主干**：`buildFilename` 每次调用都用 `new Date()` 取时间戳，连调两次（png + md）时间戳会漂移、不同名。改抽 `buildNameBase()` 一次生成 `{subdir, base}`，png/md/各图共用同一 `base`，file 模式的相对引用才对得上。

* **选区记录用文档坐标 + 边缘自动滚动**：拖框超出视口需自动滚动；矩形按**文档坐标**（`clientXY + scrollXY`）记录，投影显示时再减 `scrollXY`，故自动滚动后矩形仍锚定内容。捕获前**先隐藏整个遮罩 host**（`display:none`）再发 `SELECTION_ACTION`，确保 `captureVisibleTab` 截到干净页面。

* **响应类型收窄**：`ResponseMessage` 联合新增 `selectionDone` 变体（`filename` 可选）后，Popup 里 `'filename' in response` 会误命中它 → 改用 `'downloadId' in response` 精确收窄下载类响应。

### 7. 品牌页脚（免费版水印）+ 自定义纸张（M12/M13 实战避坑）

> ⚠️ 以下均为**已验证会出问题的方案**或关键设计决策，禁止再次走弯路。

* **❌ 禁用：页脚带按「捕获宽度」渲染后非等比塞进纸张内容框**
  页脚带初版按整个捕获宽度（如 1440px）渲染，纸张模式下被塞进较窄的 A4 内容框 → 水平缩放(~0.42)≠垂直(~0.75)，logo/文字被**横向压扁**。正解：页脚带按**最终目标宽度**渲染（贴合=内容宽、纸张=内容框宽 `contentBoxW/PT_PER_PX`），pdf-writer 一律**等比** `PT_PER_PX` 铺放（`footerWPt = footer.devW/dpr * PT_PER_PX`），永不变形。`resolvePdfFooterAndPaper` 把纸张与页脚一并解析以保证宽度一致。

* **SW 内 OffscreenCanvas 文字渲染可用**：品牌页脚的 logo + 文字用 Service Worker 里的 `OffscreenCanvas` 2D `fillText/drawImage` 渲染——**实测可正常渲染**（系统字体可用，无需 FontFace）。logo 用 `fetch(chrome.runtime.getURL('icons/icon48.png'))→createImageBitmap`。

* **❌ 自定义纸张不能改坏「贴合内容」老路径**：pdf-writer 把两种模式统一成一套几何参数（`scale`/`contentX0Pt`/`contentTopYPt`/`cssPerPage`）。贴合模式须**逐字节等价**于改造前（`scale=PT_PER_PX`、`cssPerPage=maxPagePx`、原点不变）——改造后务必回归验证老路径输出不变。

* **宽页铺竖向纸张文字必然偏小 → 阅读模式裁正文列解决**：任意网页的「真实内容宽」无法可靠判断（全宽布局塞进 A4 竖向 → 整体压到 ~0.5、文字减半）。但**阅读模式**的正文列（`#__pc_reading_root__`，~740px）是**我们自己生成的、宽度已知** → 捕获时 `cropToColumn` 横向裁到该列再铺纸，A4 竖向缩放约 0.97、文字接近原大小。**只对阅读模式裁切**，普通页不裁。

* **Pro 门控 stub + 临时测试开关（发布前移除）**：`isPro()` 读 `chrome.storage.local.license.pro`，默认 false（全部带品牌页脚=免费版）。`setPro()` 与设置页「开发者测试」卡片是**临时测试开关**，三处均标注 `⚠️ 发布前移除`，上架接真实 license 校验时一并清除。MD 页脚是纯文本（软署名，可手删）；PNG/PDF 页脚烧进像素/每页绘制（硬水印）。

### 8. 本地历史归档（IndexedDB，M14 实战避坑）

* **IndexedDB 而非 `chrome.storage.local`**：缩略图/全文装不进 storage.local 的 ~10MB；用 IndexedDB。**SW 写、history 页读共享同一库**（扩展同源）。加 `unlimitedStorage` 权限防存储紧张时被回收（无隐私警告、商店友好）。

* **历史写入绝不能影响主导出**：`recordHistory` 全程 `try/catch` 静默吞错，`addHistory` 内部再兜一层——历史失败时下载照常成功。

* **「在文件夹中显示 / 删文件」用 downloads 权限，不回读文件**：存 `downloadId`，靠 `chrome.downloads.show/open/removeFile`，无需读文件字节（也读不到）。故「合并 PDF / ZIP 批量导出」需回读资产 → Phase 1 做不了（要存完整资产，留 Phase 2）。

* **favicon 页面内 fetch 转 dataURL 缓存**：直接存 `tab.favIconUrl` 会让历史页联网加载（违背零联网）。改在页面上下文 `fetch→FileReader` 转 dataURL 存库；失败回退原 URL。

* **独立全屏页须显式登记构建入口**：`history.html` 不在 manifest 的 popup/options 中，`@crxjs` 不会自动发现 → 必须在 `vite.config.ts` 的 `build.rollupOptions.input` 显式加，否则 dist 无此页。用 `chrome.tabs.create({url: chrome.runtime.getURL('history.html')})` 打开（扩展自身页无需 web_accessible_resources）。

### 9. 网页标注引擎（文本流级，M15 实战避坑）

* **包裹 `<mark>` 的字符流不变性**：高亮用 `surroundContents` 把选区文本节点包进 `<mark>`，只改节点结构、**不改字符**——全部文本节点 nodeValue 拼接串恒定。故标注位置用「拼接串字符偏移」记（TextPosition），跨多条高亮叠加仍稳定，逐条重锚不串位。

* **重访恢复 = best-effort 重锚，非自动**：按 activeTab 模型，引擎只在用户点「标注」时注入。注入即载入 `chrome.storage.local` 该 URL 标注并重锚渲染：先按字符偏移取 Range、`toString()` 与存的文本不符再按 TextQuote（前后文 ±32 字）搜索。**刷新后高亮消失、再次激活才还原**是预期行为。

* **Shadow UI 事件 retarget**：标注 UI 在 Shadow DOM，事件冒出时 `e.target` 被重定向为 host 元素。`document` 上的 `mouseup`（捕获相位）若不判 `e.target === host` 早返回，会在点工具条/编辑弹窗时误触发"选区逻辑/关弹窗"。**必须早返回。**

* **选词浮条/弹窗须 `preventDefault` mousedown**：否则点色点/弹窗时浏览器先清空页面文字选区，高亮拿不到 Range。

* **标注存 `chrome.storage.local`，不走 SW**：注入引擎在隔离世界可**直接读写** `chrome.storage.local`（扩展同源），标注是纯文本、体积小（不占图），无需 SW 中转。按 `ann:origin+path+search`（忽略 hash）分键。

* **原生 PDF 高亮要先抹烧入底色**：PDF 导出时 `toggleHighlightBg(true)` 注入 `mark[data-ws-ann]{background:transparent!important}` 抹掉烧入色，改由 pdf-writer 的原生 `/Highlight`（QuadPoints 四角，TL/TR/BL/BR 顺序，Acrobat 兼容）+ `/Text`（笔记便签，UTF-16BE `<FEFF…>`）呈现；否则烧入色 + 注解双重叠加。整页 + 区域 PDF 都做。捕获 UI 宿主隐藏已泛化（`uiHosts`）覆盖编辑器 + 标注宿主。

* **Acrobat 交互陷阱（非 bug）**：在 Acrobat 里**拖选文字永远显示「高亮文本」**，不管下面有没有高亮注解——这不代表没生成。验证原生注解要**单击高亮本身**或看**评论面板**。实测我们的 /Highlight 可在 Acrobat 选中/删除。

* **整篇 MD 高亮的颜色靠 mark 的 `ws-hl-<色>` class**：Readability 默认剥 class/style，故 `extractMarkdown` 传 `classesToPreserve:['ws-hl-*']` 保住 class，Turndown 加 `mark` 规则按 class 还原 `<mark style=bg>`（VS Code/Obsidian 真彩色）。**颜色源不同**：PDF 原生高亮读 `chrome.storage` 存的色（`collectHighlights`），整篇 MD 读 mark 的 class。

* **❌ 开发陷阱：重载扩展但没刷页面 → 标注颜色/行为用旧版**：注入的 `<mark>` 与幂等锁 `window.__pcAnnotator__/__pcEditor__` 随页面 JS 上下文存活，扩展重载不清。旧版残留 + 幂等锁挡住重渲染 → 行为用旧代码（旧色条仍弹、MD 全退默认色等）。**改注入引擎代码后必须 F5 刷页面再测**（正常用户首次使用即新代码，不受影响）。

### 10. 统一「网页编辑器」（M7 脱敏 + M15 标注合并，V0.18）

* **合并落点**：脱敏（涂黑/马赛克/删除）+ 标注（高亮/笔记/标签）合为一个引擎 `page-annotator.ts` 的 `setupEditor`（持久底部工具条 + 统一 undo + clear-all）。旧 `page-editor.ts` 删除。**零回归红线**：高亮的 `<mark>` 格式、`ann:` 存储、`collectHighlights`/`toggleHighlightBg` 一字未改，PDF 原生注解 / MD 彩色 / 历史不受影响。M7 脱敏实现（captureUndo/pixelate 的 CORS fetch/blacktext 的 setTimeout/extractContents 前取尺寸/user-select 覆盖）逐字搬运。

* **工具条按交互分组**：左组「拖选文字生效」= 高亮4色 / 文字涂黑 / 文字马赛克；右组「点击整块生效」= 涂黑 / 马赛克 / 删除。`文字X`=拖选、裸 `X`=整块，名字 + 分隔线 + tooltip 区分（避免重名混淆）。

* **❌ 文字马赛克不能用 CSS blur**：blur 只是视觉模糊、原文仍在 DOM → 导出 PDF 会经**隐形文本层**把"马赛克"文字收进可复制层、单 HTML 源码也明文 = **泄漏**。正解：文字涂黑/文字马赛克都**真删文字**（extractContents），再以等尺寸块替换——涂黑=纯黑块，马赛克=灰棋盘格纹理块（外观区分、隐私同样安全）。图片马赛克才是真像素化（替换字节）。

* **脱敏持久化（V0.19，Step 2）**：脱敏记录存 `red:<url>`（高亮仍 `ann:`，互不干扰）。锚定：文字涂黑/文字马赛克用**文字锚**（最稳）；涂黑/马赛克/删除用**元素 selector**（就近 id 或 nth-of-type 路径，best-effort）。激活编辑器时**两阶段还原**——先在原始页面解析所有锚（Range/元素引用），再统一应用，避免逐条改 DOM 后（删除移位 nth、extractContents 移位偏移）让后续锚错位。恢复项也进撤销栈、可 clear-all。**已知边界**：元素 selector 对网页改版脆弱，找不到则静默丢该条（文字锚更稳）。

---

## 五、 代码风格与提效指令 (Workflow)

* **错误处理**：所有的 `chrome.runtime.sendMessage` 或存储操作，必须包裹 `try-catch`，并且在 catch 中检查 `chrome.runtime.lastError`，防止插件崩溃。
* **安全审计红线**：**严禁生成任何带有 `eval()` 或 `new Function()` 的动态执行代码**。MV3 的 CSP（内容安全策略）极为严格，商店会自动扫描此类安全漏洞并直接拒绝上架。
* **AI 响应缩减指令**：
  * 修改代码时，不要把整个几百行的文件全量打印出来。请仅提供修改的部分（使用 `// ... 保持原有代码不变` 注释替代）。
  * 优先提供可运行的 TypeScript 核心逻辑代码，解释尽量精简。

### 版本号约定

* 发布前统一使用 `0.x` 系列：`0.10`、`0.11`、`0.12`……以此类推。
* **严禁在正式发布前使用 `1.0`**，`1.0` 保留给首次上架 Chrome Web Store 的正式版本。
* `package.json` 的 `version` 字段与 commit 标题的版本标签保持一致。

### Commit 前的技术文档更新（强制）

**每次 commit 之前，必须先完成以下文档检查，确保踩过的坑不会在后续开发中重复：**

1. **本次开发遇到过「试了不行」的方案？** → 必须在本文件 §四 对应功能区追加一条 `❌ 禁用：…` 条目，写明：失败现象、根本原因、正确替代方案。不得只写「不要用 X」，必须写清楚**为什么不行**。

2. **本次完成了一个里程碑或较大功能？** → 在 `memory/` 目录下新建或更新对应的 `.md` 记录文件，并同步更新 `memory/MEMORY.md` 索引。记录内容包括：实现方案要点、遇到的坑与解法、已知边界。

3. **本次修改了权限、架构分工、技术栈选型？** → 同步更新本文件 §二/§三/§六 中受影响的描述，保证文件始终反映**代码库现状**，而不是历史状态。

> 技术文档与代码同等重要。一个没有记录根因的「禁用」条目，下次遇到相同场景时仍会重试；一个过时的里程碑描述，会导致后续 AI 会话做出基于错误前提的决策。

## 六、 当前开发阶段与技术边界 (Current Milestone)
  ✅ **当前所处阶段：里程碑 1–7 + 设置页（V0.9）全部完成**
* **技术栈定档**：Vue 3 (SFC) + Vite 6 + `@crxjs/vite-plugin` + Tailwind v4 + TypeScript（严格模式）。**已弃用 jsPDF，改为自写极简 PDF 写入器**（`src/background/pdf-writer.ts`）。
* **架构分工**：Popup 触发 → Service Worker 编排（`captureVisibleTab` 逐屏抓取，配额节流+重试）→ `chrome.scripting.executeScript` 注入页面脚本（`prepareCapture` 预热滚动+测量+行为式浮动检测+收集浮动元素、`captureTiles` 逐屏滚动并**逐屏同步采集**当前屏链接/文本 `collectVisible`、`hideFloating` 每屏重隐、`restorePage` 复原）→ `OffscreenCanvas` 拼接 → PNG 直接下载，或自写 PDF 写入器铺图+透明文本层+链接注解 → data URL 静默下载。
* **当前权限**：`activeTab` + `scripting` + `downloads` + `storage` + `unlimitedStorage`（storage 持久化设置；unlimitedStorage 保证 IndexedDB 历史归档不被回收）。
* **里程碑 4 关键实现（全语言可选文本）**：
  * PDF 文本层用 **Type0(Identity-H) + CIDFontType0 + 内置 glyphless 空字形字体(`glyphless-font.ts`,~1.4KB) + ToUnicode CMap**，`3 Tr` 隐形渲染。复制/搜索由 ToUnicode 保证正确 Unicode，**与字形/语言无关**——CJK/阿语/印地语等全部可复制，PDF 体积几乎不增（无需为任何语言嵌字体）。已用 poppler 实测 3010 字混排逐码点全等，并在 Chrome 验证。
  * 图片无损内嵌：画布像素 → 去 alpha RGB → `CompressionStream('deflate')` → `/FlateDecode`。
  * 链接：手写 `/Annots` 的 `/Link + /URI`。坐标 PDF 左下原点、单位 pt（1px=0.75pt），自行翻转。超 19200px(14400pt) 自动分页。
  * SW 包从 ~366KB 降到 ~13KB（弃 jsPDF/html2canvas/dompurify）。
* **坐标基准铁律**：PDF 页宽与文本/链接坐标统一用**图片自身 CSS 尺寸**（`canvas.width/dpr`），**严禁**用 `metrics.fullWidth`。
* **里程碑 5 已完成（动态页面健壮性）**：
  * ✅ **链接「错一位」根治**：废弃页顶一次性 `collectLinks/collectTextRuns`，改 `collectVisible` 由 `captureTiles` **逐屏同步采集**——截每一屏后的同一帧就地采当前屏可见链接/文本（当前 scroll 折文档坐标），与该帧图面同布局，跨趟漂移消失。SW 侧按 `href|round(x)|round(y)` / `str|round(x)|round(y)` 跨屏去重。**坑**：文本视口过滤须在**节点级**（包围盒相交），行盒/切字基于**全部** `getClientRects`——按行过滤会让跨屏节点切出不同 str 而无法去重。
  * ✅ **JS 吸附栏消重**：`prepareCapture` 加**行为式浮动检测**——在两滚动位采元素文档 Y，`|Δ文档Y − Δscroll| < tol` 者判为「随视口走的浮动」（覆盖 CSS 非 fixed/sticky 的 JS 吸附栏）。**包含去重**只留最外层容器（否则一个 fixed 顶栏带进几十个子元素）。每个浮动元素在 scroll 0 记自然 `top/bottom/left/right` 与 `pinScroll=bottom−一屏`，作为 `metrics.floating` 返回。
  * ✅ **长侧栏触底插帧完整捕获（Option 1）**：长侧栏 sticky-to-bottom（左右栏比一屏高，先 in-flow 滚动、栏底触视口底后吸附钉住）下半部分**只在「触底那一刻」以自然位置渲染过一次**，而该滚动位不落在整屏步长 tile 上 → 旧版截断。解法：`captureTiles` 对 `pinScroll>0` 的栏在 `scroll=pinScroll` **额外插一帧**并带列裁剪框；`hideFloating` 改**阈值制**（`scrollY>pinScroll` 才隐，否则恢复原始可见性 → 插帧时只有目标栏可见）；`stitchTiles` 两趟（先铺常规整屏瓦片，再把插帧按**列裁剪框叠在最上层**补回栏下半部分）。`collectVisible` 在插帧也跑 → 该段链接/文本同步采到、坐标对齐。**CSDN 实测左栏完整、PDF 文本可选/链接可点，与 FireShot 一致**。
* **里程碑 6 已完成（单 HTML 无损打包 MVP）**：
  * 注入页面的自包含 `serializePage()`（`src/background/page-serializer.ts`，同 page-agent 注入约束）：克隆 DOM → 递归内联样式表（`<link>`→`<style>`，含 `@import`/`@font-face`/`url()`，深度限 6）、`<style>` 内 url()、`<img src>`（去 srcset/lazy）、行内 `style` 背景图、favicon → 输出 `<!DOCTYPE>+outerHTML`。编排在 `capture.ts` 的 `saveSingleHtmlAndDownload()`（页面内联 → `Blob('text/html')` → data URL → 下载），返回内嵌/失败统计供 Popup 反馈。
  * **权限模型：activeTab 极简 MVP**（用户选定）。所有 `fetch` 在**页面上下文**进行，可取同源 + 带 CORS 跨域；无 CORS 跨域资产取不到 → 保留绝对 URL 并计入 `failed` 统计。**不加任何新权限**。`<all_urls>`/optional 全离线模式是后续可选。
  * **静态化快照（关键避坑）**：移除 `<script>` 与 preload 类 link；**剥离所有行内事件属性 `on*`**（否则未内联图片的 `onerror` 在线兜底、反镜像 `onerror`/handler 会在离线打开时自动联网/跳转——CSDN 实测）；移除 `<meta http-equiv=refresh>`；中和 `javascript:` URL；`<a href>` 绝对化（离线可点回原站，`target=_blank`）。
  * **fixed→static 去悬浮**：当前可见且在视口内的 `position:fixed` 元素在快照里转 `static`，避免离线打开时永远悬浮覆盖内容（CSDN 底部操作栏盖页脚）。克隆读不到计算样式 → 先在原始 DOM 标 `data-pc-defix`、克隆后即复原原始 DOM、再在副本改 position。sticky 不动（纯 CSS、离线行为忠实）。
  * **零污染**：序列化当前 DOM 状态，不回源重抓（日后裁剪/马赛克结果天然纳入）。
* **里程碑 7 已完成（脱敏编辑器，V0.8）→ 已并入统一编辑器（V0.18）**：
  * 原 `src/background/page-editor.ts`（删除/涂黑/文字涂黑/马赛克 + 撤销）**已合并进 `page-annotator.ts` 的统一「网页编辑器」并删除该文件**，实现逐字搬运保留全部避坑。详见 §四第 5、10 条。
  * 文字涂黑：`blacktext` 模式 mouseup→setTimeout(0) 解决事件冲突；马赛克：canvas 像素化（同源/带 CORS CDN），纯跨域降级 CSS blur（`data-pc-cssblur`，serializer 剥 src）。

* **里程碑 8 已完成（设置页，V0.9）**：
  * `src/shared/settings.ts`：Settings 接口（saveSubdir / nameRule），loadSettings/saveSettings 读写 `chrome.storage.local`。
  * `options.html` + `src/options/App.vue`：独立 Options 页（manifest options_ui open_in_tab），同风格暗色主题。
  * `capture.ts` buildFilename 改为 async，读设置 + 用 tab.title 生成文件名，sanitizeTitle 清理非法字符。
  * Popup 右上角齿轮按钮 → `chrome.runtime.openOptionsPage()`。

* **里程碑 9–10 已完成（阅读模式 + Markdown 导出，V0.10–V0.12）**：
  * 阅读模式 `page-reader.ts`、Markdown 导出 `page-markdown.ts`（Readability + Turndown），第三方库经 Vite `writeBundle` 平铺复制到 `dist/lib/`、`injectLib` 注入。详见 memory `m9-reading-mode-markdown.md`。

* **里程碑 11 已完成（区域框选截图，V0.13）**：
  * `src/background/page-selector.ts`：Shadow DOM 暗化遮罩拖框（box-shadow 挖洞）+ 边缘自动滚动（文档坐标，支持超视口高区域）+ 三按钮悬浮条（PNG / 可搜索 PDF / 复制 MD）+ toast，自包含注入。Popup「区域框选截图」按钮 → `START_SELECTION`；选定动作经 `SELECTION_ACTION` 回 SW 编排。
  * `capture.ts`：`captureRegion` 按矩形纵向逐屏滚动、裁到选区列宽拼接，逐屏 `collectVisible` 过滤到选区 + 坐标平移到选区原点 → **复用 `buildSearchablePdf` 得文本层 + 链接层**（框选 PDF 可搜可选可点）。
  * **可搜索 PDF 是皇冠功能**：collectVisible 输出的文档坐标 links/texts 与 buildSearchablePdf 入参结构一致，框选 PDF 仅「裁剪画布 + 过滤平移坐标」，~90% 复用既有引擎。
  * **复制 MD 为语义化**（非截图）：文字即文字、网页原本 `<img>` 即图片引用；真图按 `selectionMdImageMode` 设置 inline(base64 内嵌剪贴板)/file(独立文件 + 相对引用)，避坑见 §四第 6 条。
  * **零新增权限**：仍 `activeTab + scripting + downloads + storage`。

* **里程碑 12 已完成（品牌页脚 / 免费版水印 + 改名 Web Snapper，V0.14）**：
  * `src/shared/license.ts`：`isPro()` stub（读 `chrome.storage.local.license.pro`，默认 false=免费版）+ `setPro()`（**临时测试开关，发布前移除**）。
  * `src/background/branding.ts`：OffscreenCanvas 渲染品牌页脚带（logo+应用名链产品站 · 来源链原网页 · 日期）。免费版 PNG 底部叠带、PDF 每页底部绘制（含链接注解）、MD 末尾署名行；Pro 去除。
  * 覆盖全部输出：可视区域/整页/框选 PNG、整页/框选 PDF、整页/框选 MD。
  * 设置页「开发者测试」卡片含 Pro 解锁开关（**发布前移除**）。
  * **改名**：用户可见处 Page Catcher → **Web Snapper**（manifest 名/tooltip、Popup/Options 标题、html title、单 HTML `Saved by` 注释、默认下载子目录 `WebSnapper`、package 描述）；内部标识保留旧名。

* **里程碑 13 已完成（自定义纸张，V0.14）**：
  * `settings.ts` 新增 `pdfPaper`('fit'|'a4'|'letter') + `pdfOrientation`('portrait'|'landscape')，默认 `fit`（贴合内容=原行为）。
  * `pdf-writer.ts` 统一几何（`scale`/`contentX0Pt`/`contentTopYPt`/`cssPerPage`）：纸张模式把内容等比缩放铺进标准纸、按纸高分页留 10mm 边距，文本/链接/页脚同步缩放重定位；**贴合模式逐字节等价于改造前**。
  * 整页 + 框选 PDF 都遵循设置。`resolvePdfFooterAndPaper` 联合解析纸张 + 等比页脚。
  * **阅读模式裁正文列**（`getReadingContentBox` + `cropToColumn`）：阅读模式导出时横向裁到 740px 正文列去两侧空白 → A4 竖向缩放约 0.97、文字接近原大小。「阅读模式 → A4 竖向」是可读打印的最佳路径。

* **里程碑 14 已完成（本地历史归档 Phase 1，V0.15）**：
  * `src/shared/history.ts`：IndexedDB 封装（`addHistory`/`listHistory`/`deleteHistory`/`clearHistory`），SW 写、history 页读共享同库。
  * 捕获下载成功后 `recordHistory` 写入：URL/时间/标题/favicon(页面内 fetch 转 dataURL)/捕获方式/格式/文件名/downloadId + **SHA-256 哈希** + **全文检索文本**(复用 textRuns/Markdown) + **缩略图**(本地 canvas 缩放)。覆盖全部 PNG/PDF/MD/HTML 导出（仅复制未下载的 MD 不入库）。
  * `history.html` + `src/history/App.vue`：独立全屏页（Popup 时钟图标进入），全文搜索 + 卡片网格 + 打开原网页/`downloads.show` 定位/`downloads.open`/删记录/`downloads.removeFile` 删文件/清空。纯本地 0ms、零云端。
  * 新增 `unlimitedStorage` 权限。避坑见 §四第 8 条。Phase 2（合并 PDF/ZIP 批量导出，需存完整资产）未做。

* **里程碑 15 已完成（网页标注 Phase 1，V0.17 — 切片 1–4 全通）**：
  * 切片 1 标注引擎（高亮/笔记/标签/持久化/重锚）；切片 2 烧进 PNG/单HTML（捕获时隐藏 UI 宿主，高亮 mark 在正文照常截入）。
  * 切片 3 🏆 **原生 PDF 注解**：pdf-writer 加 `/Highlight`+`/Text`，导出时抹烧入底色改原生注解；**整页 + 区域 PDF** 都通，Acrobat 实测可选中/删除。
  * 切片 4 **科研 Markdown**：Popup「导出标注笔记」聚合彩色 `<mark>` + 笔记/标签（按文档序，顶部汇总标签）。
  * **整篇「导出 Markdown」也带高亮**：mark 加 `ws-hl-<色>` class，Readability `classesToPreserve` + Turndown 规则还原彩色——三种整页导出（PNG/PDF/MD）高亮一致。避坑见 §四第 9 条。
  * **统一「网页编辑器」（V0.18）**：M7 脱敏（涂黑/马赛克/删除）+ M15 标注（高亮/笔记/标签）合为一个引擎 `page-annotator.ts` 的 `setupEditor`，持久工具条按交互分组（拖选文字：高亮/文字涂黑/文字马赛克 · 点击整块：涂黑/马赛克/删除）+ 统一 undo/clear-all；旧 page-editor.ts 删除。文字马赛克=真删字+灰棋盘格纹理块（CSS blur 会经 PDF 文本层泄漏）。**脱敏也持久化（V0.19）**：存 `red:<url>`、激活时两阶段重锚还原。避坑见 §四第 10 条。
  * Phase 2（画布级：自由勾画/箭头/画框/序号徽章，融进框选悬浮条）未做。
  * **历史遗留块（保留备查）——原切片 1（V0.16）**：
  * `src/shared/annotations.ts`：标注数据模型（多色高亮 + 笔记 + 标签）+ 配色 + 存储键约定。
  * `src/background/page-annotator.ts`：注入页面的标注引擎（自包含）。选词浮条多色高亮（包裹 `<mark>` 进宿主 DOM，现有截图/PDF/单HTML/MD 管线自动渲染）；点高亮弹窗改色/笔记/标签/删除；存 `chrome.storage.local` 按 URL；重访 best-effort 重锚（TextPosition + TextQuote）。Popup「网页标注」按钮启动。避坑见 §四第 9 条。
  * **后续切片**：切片 2 烧图导出验证；切片 3 🏆 pdf-writer 加 `/Highlight`+`/Text` 原生 PDF 注解（招牌护城河）；切片 4 科研 Markdown 聚合（按颜色/tag 分组）。
  * **图标定稿**：真实 logo `websnapper3.png`（红文档+代码+橙色对焦框）→ `gen-icons.mjs` 生成全套；工具栏用简化「橙色对焦框」`action16/32`（`action.default_icon`，16px 清晰）；Popup/Options 头部改用真实 logo 图。

* **已知边界 / 后续待办**：
  * 单 HTML：跨域无 CORS 图片/字体不内联；iframe、Shadow DOM、canvas、srcset 暂不处理；超大页可能超时（SW 分块状态未做）。
  * 长截图/PDF：右栏多层嵌套内滚只渲首屏（公认天花板，不追）；页内锚点 `#标题` PDF 内跳章节未做；画布单边超 32767px 报错。
  * 区域框选：纯 canvas/图表（无真实 `<img>`）的 MD 无图（应走 PNG/PDF）；超视口长选区未加载的懒加载图取不到（MD 不滚动触发懒加载）；横向滚动页选区捕获按 scrollX=0，水平偏移内容可能错位。
  * 自定义纸张：全宽布局网页铺 A4 竖向文字会偏小（建议先开阅读模式或用横向）；小区域框选铺标准纸会被放大铺满纸宽（略糊）；普通网页（非阅读模式）的真实内容宽无法可靠判断、不自动裁白边。

* **本阶段严禁编写的代码**：
  * 禁止考虑多标签页协同、媒体嗅探/录制以及任何本地 EXE 的逻辑。