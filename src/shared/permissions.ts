// optional_host_permissions 运行时申请（仅扩展页面可调 chrome.permissions）。
// 图床访问改为按需：导出带图对话前，按【当前平台】只申请该平台的图床 host（提示短、精准），授权一次记住。

import { IMAGE_HOSTS } from './image-hosts'
import { ONDEMAND_PLATFORM_MATCHES } from './platform-hosts'
import type { DetectedPlatform } from './messages'

/**
 * 长尾平台首次使用前申请其【页面 host】权限（optional）。**必须在用户手势内调用**。
 * - 核心 3 平台（不在 ONDEMAND 表）/ 未识别 → 直接 true（开箱即用，无需申请）。
 * - 已授权 → true。未授权 → 弹 Chrome 权限框（仅列该平台 1–N 个域）；拒绝/失败 → false（上层提示无法在该站使用）。
 */
export async function ensurePlatformHostAccess(platform: DetectedPlatform): Promise<boolean> {
  const origins = ONDEMAND_PLATFORM_MATCHES[platform]
  if (!origins?.length) return true // 核心平台或未识别 → 无需按需申请
  try {
    if (await chrome.permissions.contains({ origins })) return true
    return await chrome.permissions.request({ origins })
  } catch {
    return false
  }
}

/** 该长尾平台是否已授权页面 host（popup 据此决定是否显示「启用」引导）。核心平台/未识别恒 true。 */
export async function hasPlatformHostAccess(platform: DetectedPlatform): Promise<boolean> {
  const origins = ONDEMAND_PLATFORM_MATCHES[platform]
  if (!origins?.length) return true
  try {
    return await chrome.permissions.contains({ origins })
  } catch {
    return false
  }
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
