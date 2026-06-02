// Obsidian 集成（M·1.x 起步）：用 `obsidian://new` URI 直接在用户的 Obsidian 里创建笔记。
// 本地优先——零 OAuth、零联网、零第三方插件、零额外权限（仅触发自定义协议）。纯函数、可测。
// 长对话 URI 的 content 会超长（自定义协议经 OS 命令行传递有长度上限，CJK encode 膨胀更快）→
// 调用方改用 clipboard 模式（正文走系统剪贴板、URL 只带 vault/name），绕过长度墙仍直接进库；
// 再不行（剪贴板写入失败）才降级为下载 .md。

export interface ObsidianTarget {
  /** 目标仓库名；留空则 Obsidian 用最后打开的仓库。 */
  vault?: string
  /** 笔记名（标题，须已做文件名清洗）。 */
  name: string
  /** Markdown 正文（clipboard=true 时可省略，Obsidian 改从系统剪贴板取正文）。 */
  content?: string
  /** true=用 Obsidian 剪贴板模式（正文从系统剪贴板取），绕过 URL 长度上限，长对话也能直接进库。 */
  clipboard?: boolean
}

/** 自定义协议 URL 的保守长度上限（Windows 命令行参数 ~8191，留余量）。超过则调用方改走 clipboard 模式。 */
export const OBSIDIAN_URI_MAX = 8000

/** 构造 `obsidian://new?...` URI。content/name 由 URLSearchParams 标准编码；clipboard=true 时不带 content。 */
export function buildObsidianUri(t: ObsidianTarget): string {
  const params = new URLSearchParams()
  if (t.vault?.trim()) params.set('vault', t.vault.trim())
  params.set('name', t.name)
  // 剪贴板模式：Obsidian 从系统剪贴板取正文（绕过 URL 长度墙）；否则把正文塞进 content 参数。
  if (t.clipboard) params.set('clipboard', 'true')
  else params.set('content', t.content ?? '')
  return `obsidian://new?${params.toString()}`
}

/** URI 是否在协议长度上限内（短对话可一键直达；超则降级 .md）。 */
export function obsidianUriFits(uri: string): boolean {
  return uri.length <= OBSIDIAN_URI_MAX
}
