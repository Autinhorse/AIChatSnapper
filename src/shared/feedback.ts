// 用户反馈：把「提功能需求」「报告问题」导向官网表单（数据收集归网站隐私政策管）。
// ⚠️ 扩展只「开网页 + 把匿名诊断放剪贴板」，绝不自动上传任何对话内容/诊断到我方服务器
//    —— 不破「零上传我方」核心承诺，扩展隐私政策零负担。URL 只带非敏感上下文（版本/平台/语言）。
// 纯函数、可测。

// 官网【共享】反馈页基址：所有扩展共用同一入口，靠 `app` 参数（=aichatsnapper）区分来源。
// 改址只动此处。`app` 由 buildFeedbackUrl 注入。
export const FEEDBACK_BASE_URL = 'https://browserextensions.co/feedback'

export interface FeedbackContext {
  /** 扩展版本（帮归类，非敏感）。 */
  version?: string
  /** 当前平台（非敏感；'unknown' 不带）。 */
  platform?: string
  /** 界面语言（让网站表单本地化）。 */
  locale?: string
}

/** 构造反馈页 URL：type=feature（功能需求）/ bug（报告问题）+ 非敏感上下文。 */
export function buildFeedbackUrl(type: 'feature' | 'bug', ctx: FeedbackContext = {}): string {
  const p = new URLSearchParams()
  p.set('type', type)
  p.set('app', 'aichatsnapper')
  if (ctx.version) p.set('v', ctx.version)
  if (ctx.platform && ctx.platform !== 'unknown') p.set('platform', ctx.platform)
  if (ctx.locale) p.set('lang', ctx.locale)
  return `${FEEDBACK_BASE_URL}?${p.toString()}`
}
