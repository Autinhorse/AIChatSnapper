// 各平台【跨域图床】host 模式 —— 用于按需申请的 optional_host_permissions（安装时不要、首次导图才请求）。
//
// 为什么是 optional：图床白名单随支持的平台增长（每个能生图的模型一组图床），全塞 host_permissions 会让
// 安装时权限列表越来越长、商店观感重。改为安装时只要平台页面源，首次导出带图对话时按【当前平台】只申请
// 该平台的图床（提示短、精准），用户授权一次后记住。拒绝则图退占位、不阻断导出。
//
// 注意：这里只列【无 CORS 头的跨域图床】——同源 backend-api 签名图由 content script 读 `<img>` 像素、
// 不需 host 权限；公共 CORS 友好图床（ACAO:*，如 flagcdn）由 SW 两段式 omit 取、也不需权限。
// manifest.ts 取本表的并集作 optional_host_permissions；popup 导出前按平台取对应组申请。

/** 平台标识 → 该平台跨域图床 host 模式列表。键与 Platform / DetectedPlatform 一致。 */
export const IMAGE_HOSTS: Record<string, string[]> = {
  // oaiusercontent.com=生成图/上传图；images.openai.com=新版内联图（`/static-rsc-*/…?purpose=inline`，
  // 无 CORS 头 + 页面里常无匹配 <img>（不同尺寸/srcset）→ content 读像素失败 → 必须 SW + 该 host 权限取。
  // 用精确子域而非 *.openai.com，权限提示只点名 images.openai.com（范围最小，不吓人）。
  chatgpt: ['https://*.oaiusercontent.com/*', 'https://images.openai.com/*'],
  gemini: ['https://*.googleusercontent.com/*', 'https://*.gstatic.com/*'],
  perplexity: [
    'https://pplx-res.cloudinary.com/*', // Cloudinary（缩略/上传）
    'https://user-gen-media-assets.s3.amazonaws.com/*', // Seedream 生成图（S3 签名 URL，无 CORS 头）
  ],
  doubao: ['https://*.byteimg.com/*'], // 字节 CDN
  qwen: ['https://*.aliyuncs.com/*', 'https://*.alicdn.com/*'], // 阿里 OSS
  claude: ['https://*.anthropic.com/*'],
  // ❌ 旧值 ['https://*.x.ai/*'] 取不到对话内显示图：真机实测显示图在 assets.grok.com
  //   （`https://assets.grok.com/users/<uid>/generated/<id>/image.jpg`，跨域 grok.com），*.x.ai 不覆盖。
  //   imagine-public.x.ai 是【分享卡片】图（og:image）、非对话内显示图。
  // 用【精确子域】而非 `*.grok.com` 通配——通配会让权限提示显示成「grok.com 上的所有数据」（吓人）；
  //   精确到图床 CDN 域，提示只点名 assets.grok.com（Chrome 无「只读」权限，仍带「更改」字样，但范围最小）。
  grok: ['https://assets.grok.com/*', 'https://assets.grokusercontent.com/*', 'https://imagine-public.x.ai/*'],
  deepseek: ['https://*.deepseek.com/*'],
  kimi: ['https://*.moonshot.cn/*'],
  mistral: ['https://*.mistral.ai/*'],
}

/** 所有图床 host 的去重并集（manifest optional_host_permissions 用）。 */
export const ALL_IMAGE_HOSTS: string[] = Array.from(new Set(Object.values(IMAGE_HOSTS).flat()))

/**
 * 站点 favicon / 图标服务图（搜索引文里的来源小图标，如 `google.com/s2/favicons?domain=…`、`/favicon.ico`）。
 * 这类是引文装饰、非对话内容；且 favicon 服务（Google s2 等）不带 CORS 头、又不在图床白名单 → SW fetch 必被
 * CORS 拦、跨域 <img> 读像素又污染 canvas，取字节注定失败、只会刷报错。故【抽取时不收 + 内联时不取】。
 */
export function isFaviconSrc(src: string): boolean {
  return /\/s2\/favicons\b/i.test(src) || /\/favicon\.(ico|png|svg|jpg)(\?|$)/i.test(src)
}
