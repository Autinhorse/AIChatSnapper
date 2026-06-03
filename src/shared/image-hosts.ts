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
  chatgpt: ['https://*.oaiusercontent.com/*'], // 生成图/上传图
  gemini: ['https://*.googleusercontent.com/*', 'https://*.gstatic.com/*'],
  perplexity: [
    'https://pplx-res.cloudinary.com/*', // Cloudinary（缩略/上传）
    'https://user-gen-media-assets.s3.amazonaws.com/*', // Seedream 生成图（S3 签名 URL，无 CORS 头）
  ],
  doubao: ['https://*.byteimg.com/*'], // 字节 CDN
  qwen: ['https://*.aliyuncs.com/*', 'https://*.alicdn.com/*'], // 阿里 OSS
  claude: ['https://*.anthropic.com/*'],
  grok: ['https://*.x.ai/*'],
  deepseek: ['https://*.deepseek.com/*'],
  kimi: ['https://*.moonshot.cn/*'],
  mistral: ['https://*.mistral.ai/*'],
}

/** 所有图床 host 的去重并集（manifest optional_host_permissions 用）。 */
export const ALL_IMAGE_HOSTS: string[] = Array.from(new Set(Object.values(IMAGE_HOSTS).flat()))
