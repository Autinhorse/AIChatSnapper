// optional_host_permissions 运行时申请（仅扩展页面可调 chrome.permissions）。
// 图床访问改为按需：导出带图对话前，按【当前平台】只申请该平台的图床 host（提示短、精准），授权一次记住。

import { IMAGE_HOSTS } from './image-hosts'
import type { DetectedPlatform } from './messages'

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
