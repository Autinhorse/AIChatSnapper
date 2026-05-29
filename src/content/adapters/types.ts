import type { Conversation, Platform } from '@/shared/conversation'

/**
 * 平台适配器：把当前页面的 DOM 抽取为统一 ConversationModel。
 * 每个平台一个实现，导出层对其无感知（解耦红线）。
 */
export interface DOMAdapter {
  readonly platform: Platform
  /** 当前页面是否是一个可抽取的对话页（best-effort）。 */
  canExtract(): boolean
  /** 抽取整段对话。异步：可能需要逐屏滚动以挂载虚拟滚动卸载掉的消息。 */
  extract(): Promise<Conversation>
}
