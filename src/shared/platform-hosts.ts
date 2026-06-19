// 平台页面 host（content script 注入范围 + 抓取所需 host 权限）。
//
// 分两档（降低安装弹窗——主力客户海外，安装时只声明 3 个国际主流平台，其余按需申请）：
//  • 核心 3 平台（ChatGPT / Claude / Gemini）：写进 manifest 静态 content_scripts + host_permissions，
//    开箱即用、页面加载即注入。
//  • 长尾 7 平台（DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral / 通义千问）：放进
//    optional_host_permissions，用户首次在该平台导出时按需申请（permissions.request）。授权后
//    popup 的 ensureContentScript 用 chrome.scripting.executeScript 注入 content script 即可抓取
//    （无需 registerContentScripts——本品所有抓取/选择导出都由 popup 触发、每次按需注入）。
//
// host 模式须与 messages.ts 的 detectPlatform 覆盖的域名一致（含各 www/旧域变体）。

/** 核心平台页面 host（静态 content_scripts.matches + host_permissions 用）。 */
export const CORE_PLATFORM_MATCHES: string[] = [
  'https://chatgpt.com/*',
  'https://chat.openai.com/*',
  'https://claude.ai/*',
  'https://gemini.google.com/*',
]

/** 长尾平台标识 → 该平台页面 host 模式（optional_host_permissions + 按需 request）。键与 DetectedPlatform 一致。 */
export const ONDEMAND_PLATFORM_MATCHES: Record<string, string[]> = {
  deepseek: ['https://chat.deepseek.com/*'],
  grok: ['https://grok.com/*'],
  perplexity: ['https://www.perplexity.ai/*', 'https://perplexity.ai/*'],
  doubao: ['https://www.doubao.com/*', 'https://doubao.com/*'],
  kimi: ['https://www.kimi.com/*', 'https://kimi.com/*', 'https://kimi.moonshot.cn/*'],
  mistral: ['https://chat.mistral.ai/*'],
  qwen: ['https://www.qianwen.com/*', 'https://qianwen.com/*', 'https://www.tongyi.com/*', 'https://tongyi.com/*', 'https://chat.qwen.ai/*', 'https://qwen.ai/*'],
}

/** 所有长尾平台 host 的去重并集（manifest optional_host_permissions 用）。 */
export const ALL_ONDEMAND_PLATFORM_MATCHES: string[] = Array.from(new Set(Object.values(ONDEMAND_PLATFORM_MATCHES).flat()))

/** 该平台是否为长尾（需按需申请页面 host 权限）。核心 3 平台恒 false（开箱即用）。 */
export function isOnDemandPlatform(platform: string): boolean {
  return platform in ONDEMAND_PLATFORM_MATCHES
}
