# M2 — 格式保真引擎 + Markdown + TXT（V0.3）

## 范围决策（与用户对齐）
- **highlight.js / KaTeX 渲染层不在 M2**，下沉到 M5(PDF)/M6(Word) 真实消费点：MD/TXT 只需原文 `$..$` LaTeX（walker 已内联）+ ```lang 围栏，无需语法着色/公式渲染。符合「代码克制」。
- **CJK 在 MD/TXT 靠 UTF-8 自动保真**（data URL `charset=utf-8` + `encodeURIComponent` 正确处理多字节）。字体内嵌是 PDF 专属（M5）。

## 块模型定稿
- `ListItem.children?: ListItem[]` → **`sublist?: ListBlock`**：嵌套列表保留自己的有序/无序信息（之前会丢）。walker `listItems` 同步改为构造 ListBlock。

## Markdown 序列化器（`serializers/markdown.ts`）
- 文档头：`# 标题` + `> 来源/导出时间/模型` 引用块；消息间 `**角色**` 粗体标签 + `---` 分隔（不用 `##` 标题，避免与正文标题层级冲突）。
- **围栏代码反引号防撞**：取「代码内最长连续反引号 + 1」且 ≥3 → 代码含 ``` 时用 4 个反引号包裹。已验证。
- **嵌套列表 CommonMark 对齐**：子列表缩进 = 父标记宽度 + 1 空格（`1. ` → 3 空格，`- ` → 2 空格）。**固定 2 空格在有序父项下 GitHub 不认**，故按 marker.length 算。
- GFM 表格：单元格转义 `|`→`\|`、`\n`→`<br>`；按最大列数补齐。
- 块公式 `$$\n latex \n$$`；引用递归序列化后逐行加 `> `；thinking→`<details>`；html 原样透传。

## TXT 序列化器（`serializers/txt.ts`）
- `stripInline` 去 `**`/`_`/`~~`/`` ` ``/`[](url)`（链接保留 `text (url)`）；`$..$` 公式原样留。
- 角色 `【...】`、消息间 `─×48` 分隔；表格 ` | ` 拼；引用缩进 4 空格；html 正则去标签。

## 注册 / 接线
- `serializers/index.ts`：`ExportFormat = 'json'|'markdown'|'txt'`，`serialize()` switch 三分支（mime/ext：md=text/markdown、txt=text/plain）。
- `serializers/common.ts`：`roleLabel`/`platformName`（M12 接 i18n）。
- Popup：三档格式选择器（基础版；M8 做记忆上次 + 设置页）。

## 验证方式
- 序列化器是**纯函数**（SW 内运行，无 DOM 依赖），可脱离浏览器用 `npx tsx` 跑样例对话验证——M2 已用覆盖全块类型的样例确认 MD/TXT/JSON 输出正确。M4 将把这类样例固化为单测。
