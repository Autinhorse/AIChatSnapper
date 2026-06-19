// optional_host_permissions 运行时申请（仅扩展页面可调 chrome.permissions）。
// 图床访问改为按需：导出带图对话前，按【当前平台】只申请该平台的图床 host（提示短、精准），授权一次记住。

import { IMAGE_HOSTS } from './image-hosts'
import { ONDEMAND_PLATFORM_MATCHES } from './platform-hosts'
import type { DetectedPlatform } from './messages'

/**
 * 「媒体访问」origins = 该平台的【图片资源 host】并集：
 *  • 长尾平台的页面 host（optional）——使 SW 能取该站同源签名图；同时这就是用户期望的「按需站点访问」；
 *  • 该平台跨域图床 CDN（IMAGE_HOSTS）。
 * 核心 3 平台页面 host 安装时已有，故只含其图床。
 *
 * ⚠ 设计要点：图片嵌入是 best-effort 增强，**抽取/导出本身只靠 activeTab、不需要这些 optional 权限**。
 *   因此这些权限【绝不在导出流程中途申请】（chrome.permissions.request 会关闭 popup → 正在进行的导出丢失）。
 *   改由 popup 一个【独立的引导横幅】显式申请：授权一次（弹框会关 popup→重开即可），之后导出自动带图。
 */
function mediaOrigins(platform: DetectedPlatform): string[] {
  return Array.from(new Set([...(ONDEMAND_PLATFORM_MATCHES[platform] ?? []), ...(IMAGE_HOSTS[platform] ?? [])]))
}

/** 申请当前平台的媒体访问（图床 + 长尾页面 host）。**必须在用户手势内、独立于导出流程调用**。无可申请项→true。 */
export async function ensureMediaAccess(platform: DetectedPlatform): Promise<boolean> {
  const origins = mediaOrigins(platform)
  if (!origins.length) return true
  try {
    if (await chrome.permissions.contains({ origins })) return true
    return await chrome.permissions.request({ origins })
  } catch {
    return false
  }
}

/** 当前平台媒体访问是否已全部授权（popup 据此决定是否显示「启用图片」引导）。无可申请项→true。 */
export async function hasMediaAccess(platform: DetectedPlatform): Promise<boolean> {
  const origins = mediaOrigins(platform)
  if (!origins.length) return true
  try {
    return await chrome.permissions.contains({ origins })
  } catch {
    return false
  }
}

/** 媒体访问的人类可读域名列表（引导横幅展示用）。 */
export function mediaHostLabels(platform: DetectedPlatform): string[] {
  return mediaOrigins(platform).map((o) => o.replace(/^https?:\/\//, '').replace(/\/\*$/, ''))
}

/**
 * 首次导出前申请当前平台图床的 host 权限（optional）。**必须在用户手势（点击）内、长异步之前调用**
 * （transient activation 仅 ~5s）。
 * - 已授权 / 该平台无跨域图床 / 未识别 → 直接返回（不弹窗）。
 * - 未授权 → 弹 Chrome 权限提示（仅列该平台 1–2 个域）。拒绝/失败 → 返回 false，导出仍继续
 *   （跨域图退占位；同源图、公共 CORS 图床不受影响）。
 */
export async function ensureImageHostAccess(platform: DetectedPlatform): Promise<boolean> {
  const origins = IMAGE_HOSTS[platform]
  if (!origins?.length) return true
  try {
    if (await chrome.permissions.contains({ origins })) return true
    return await chrome.permissions.request({ origins })
  } catch {
    return false
  }
}
