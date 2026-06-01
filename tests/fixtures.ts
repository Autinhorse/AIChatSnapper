// 脱敏合成 fixture：照三平台真实 DOM 结构手搓（2026-05-29 核对），内容为假。
// 不含任何真实对话——真实页面 HTML 含隐私，禁止入库（.gitignore 挡 /*.html）。
// 这些 fixture 是适配器选择器 / walker 行为的回归基线。

// ChatGPT：[data-message-author-role] + .markdown；代码块前有语言标签 div（应被丢弃）。
export const CHATGPT_HTML = `
<div data-message-author-role="user" data-message-id="u1">
  <div class="whitespace-pre-wrap">第一个问题</div>
</div>
<div data-message-author-role="assistant" data-message-id="a1" data-message-model-slug="gpt-5">
  <div class="markdown">
    <p>这是 <strong>加粗</strong> 和 <code>行内码</code>。</p>
    <h2>小标题</h2>
    <div class="code-wrap">
      <div class="lang-label">python</div>
      <div class="overflow"><pre><code class="language-python">print("hi")</code></pre></div>
    </div>
    <ol>
      <li>第一步</li>
      <li>第二步<ul><li>子项</li></ul></li>
    </ol>
  </div>
</div>
`

// Claude：[data-testid=user-message] + .font-claude-response > .standard-markdown。
// 助手抽取只取 .standard-markdown 内容 → 「思考过程」摘要（在其外，展开态是 grid-rows-[auto_auto]
// 的 row-start-1，折叠态是 grid-rows-[0fr]）应被自然排除。此处用展开态结构作回归基线。
export const CLAUDE_HTML = `
<div data-testid="user-message"><p>用户的问题</p></div>
<div class="font-claude-response">
  <div class="grid grid-rows-[auto_auto] min-w-0">
    <div class="row-start-1 col-start-1 min-w-0"><div class="text-text-300"><p>THINKING_SHOULD_BE_EXCLUDED 思考过程摘要</p></div></div>
    <div class="row-start-2 col-start-1 min-w-0">
  <div><div class="standard-markdown">
    <p class="font-claude-response-body">回答里有 <code>代码</code>。</p>
    <div class="code-wrap">
      <div class="text-text-500">powershell</div>
      <div class="overflow-x-auto"><pre class="code-block__code"><code class="language-powershell">irm x | iex</code></pre></div>
    </div>
    <p class="font-claude-response-body">独立成行的公式：</p>
    <span class="katex-display"><span class="katex"><span class="katex-mathml"><math><semantics><annotation encoding="application/x-tex">E = mc^2</annotation></semantics></math></span><span class="katex-html">E=mc2</span></span></span>
    <span class="katex-display"><span class="katex"><span class="katex-mathml"><math><semantics><annotation encoding="application/x-tex">F = G\\frac{m_1 m_2}{r^2}</annotation></semantics></math></span><span class="katex-html">F=G...</span></span></span>
    <p class="font-claude-response-body">公式后面还有正文，不能被吞掉。</p>
    <table><thead><tr><th>列A</th><th>列B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>
  </div></div>
    </div>
  </div>
  <div class="overflow-hidden min-w-0"></div>
</div>
`

// Gemini：<user-query>（.query-text 内含 sr-only「You said」）+ <model-response>（.markdown）。
export const GEMINI_HTML = `
<user-query data-message-id="msg-user-1">
  <span class="user-query-bubble-with-background">
    <div role="heading" class="query-text">
      <span class="cdk-visually-hidden screen-reader-user-query-label"> You said </span>
      <p class="query-text-line">Gemini 的问题</p>
    </div>
  </span>
</user-query>
<model-response>
  <message-content><div class="markdown">
    <p>Gemini 的回答，行内 <span class="math-inline" data-math="E"><span class="katex"><span class="katex-html">E</span></span></span> 在此。</p>
    <div class="math-block" data-math="E = mc^2"><span class="katex-display"><span class="katex"><span class="katex-html">E=mc2</span></span></span></div>
    <ol><li>一</li><li>二</li></ol>
  </div></message-content>
</model-response>
`

// DeepSeek：每条 `.ds-message`；助手含 `.ds-assistant-message-main-content`(=.ds-markdown)，用户文本在 `.fbb737a4`。
// 角色靠「是否含助手正文容器」判，不靠哈希类。代码块 md-code-block 含 banner+pre，块公式 katex-display 带 annotation。
export const DEEPSEEK_HTML = `
<div class="d29f3d7d ds-message _63c77b1"><div class="fbb737a4">DeepSeek 的问题</div></div>
<div class="ds-message _63c77b1"><div class="ds-markdown ds-assistant-message-main-content">
  <p class="ds-markdown-paragraph">回答里有 <code>代码</code>。</p>
  <div class="md-code-block md-code-block-dark"><div class="md-code-block-banner-wrap"><div class="md-code-block-banner">python</div></div><pre><span>print("hi")</span></pre></div>
  <p class="ds-markdown-paragraph">独立成行的公式：</p>
  <div class="katex-display ds-markdown-math"><span class="katex"><span class="katex-mathml"><math><semantics><annotation encoding="application/x-tex">E = mc^2</annotation></semantics></math></span><span class="katex-html">E=mc2</span></span></div>
  <p class="ds-markdown-paragraph">公式后面还有正文，不能被吞掉。</p>
</div></div>
`

// Grok：每条 `.message-bubble`；用户气泡带 `bg-surface-l1` 背景类（判角色靠它，正文容器两者同名）；
// 正文 `.response-content-markdown`；助手「Thought for Xs」推理在外层 `.thinking-container`（不在正文内）。
// 块公式无 .katex-display，是 <p> 内嵌 .katex（annotation 原文 LaTeX）→ walker 当行内 $..$。
export const GROK_HTML = `
<div class="message-bubble bg-surface-l1 border prose"><div class="response-content-markdown markdown"><p>Grok 的问题</p></div></div>
<div class="message-bubble prose w-full max-w-none">
  <div class="thinking-container mb-3"><p>Thought for 5s 这段思考过程不应进默认导出</p></div>
  <div class="response-content-markdown markdown">
    <p>回答里有 <code>代码</code>。</p>
    <pre><code>print("hi")</code></pre>
    <h3>小标题</h3>
    <p>行内公式 <span class="katex"><span class="katex-mathml"><math><semantics><annotation encoding="application/x-tex">a^2+b^2=c^2</annotation></semantics></math></span><span class="katex-html">a2+b2=c2</span></span> 在此。</p>
  </div>
</div>
`

// Perplexity：答案引擎。用户提问 `.group/query`、答案 `.prose`（块公式 .katex-display 带 annotation）。
// 两者 DOM 顺序交替，混合选择器 + roleOf(.group/query→user) 判别。
export const PERPLEXITY_HTML = `
<div class="group/query"><span class="whitespace-pre-wrap">Perplexity 的问题</span></div>
<div class="prose dark:prose-invert">
  <p>回答里有 <code>代码</code>。</p>
  <pre><code>print("hi")</code></pre>
  <h2>小标题</h2>
  <div class="katex-display"><span class="katex"><span class="katex-mathml"><math><semantics><annotation encoding="application/x-tex">E=mc^2</annotation></semantics></math></span><span class="katex-html">E=mc2</span></span></div>
</div>
`

// 豆包：每条 `[data-message-id]`；用户含 `.whitespace-pre-wrap`（判角色），助手正文在 `[data-render-engine]`。
// （豆包 KaTeX 无 annotation/无 katex-display → 公式 LaTeX 不可还原，fixture 不测公式，只测非公式内容。）
export const DOUBAO_HTML = `
<div data-message-id="u1" class="flex-row flex"><div class="whitespace-pre-wrap">豆包 的问题</div></div>
<div data-message-id="a1" class="relative flex-row"><div data-render-engine="md"><div class="container">
  <p>这是一段足够长的助手回答正文，里面有 <code>代码</code>，确保 pre 之外的文本不算短，避免代码块塌缩启发式误吞标题与列表。</p>
  <pre><code>print("hi")</code></pre>
  <h3>小标题</h3>
  <ul><li>项一</li><li>项二</li></ul>
</div></div></div>
`

// Kimi：每条 `.segment-container`；用户含 `.user-content`（判角色），助手正文 `.markdown`。
// 用户气泡旁有 .segment-user-actions（Edit/Copy/Share）→ 从 .user-content 抽取排除按钮噪声。
export const KIMI_HTML = `
<div class="segment-container"><div class="user-content">Kimi 的问题</div><div class="segment-user-actions">Edit Copy Share</div></div>
<div class="segment-container"><div class="segment-assistant-actions-content"></div><div class="markdown">
  <p>这是一段足够长的助手回答正文，里面有 <code>代码</code>，确保 pre 之外文本不算短、不触发代码塌缩。</p>
  <pre><code class="language-python">print("hi")</code></pre>
  <h3>小标题</h3>
  <ul><li>项一</li></ul>
</div></div>
`

// Mistral Le Chat：每条 `[data-message-author-role]`（同 ChatGPT 约定）；助手正文 `[class*="markdown"]`，
// 用户 `.whitespace-pre-wrap`（旁有时间戳兄弟 → 从此容器抽取排除）。KaTeX 带 annotation + katex-display（公式完整）。
export const MISTRAL_HTML = `
<div data-message-author-role="user"><div class="whitespace-pre-wrap">Mistral 的问题</div><span class="text-xs">4:47pm</span></div>
<div data-message-author-role="assistant"><div class="prose-markdown">
  <p>这是一段足够长的助手回答正文，里面有 <code>代码</code>，确保 pre 之外文本不算短、不触发代码塌缩启发式。</p>
  <pre><code class="language-js">const a = 1</code></pre>
  <h3>小标题</h3>
  <div class="katex-display"><span class="katex"><span class="katex-mathml"><math><semantics><annotation encoding="application/x-tex">E=mc^2</annotation></semantics></math></span><span class="katex-html">E=mc2</span></span></div>
</div></div>
`

// 通义千问：混合选择器，用户 message-select-wrapper-question(正文 question-text-card)、
// 助手 message-select-wrapper-answer(正文 markdown-pc-special-class，KaTeX 带 annotation)。哈希类用属性子串匹配。
export const QWEN_HTML = `
<div class="message-select-wrapper-question-oonUAN"><div class="question-text-card">通义 的问题</div></div>
<div class="message-select-wrapper-answer-rqWekn"><div class="markdown-pc-special-class">
  <p>这是一段足够长的助手回答正文，里面有 <code>代码</code>，确保 pre 之外文本不算短、不触发代码塌缩启发式。</p>
  <pre><code class="language-python">print("hi")</code></pre>
  <h3>小标题</h3>
  <ul><li>项一</li></ul>
</div></div>
`
