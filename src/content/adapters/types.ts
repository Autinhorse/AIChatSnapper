import type { Conversation, Platform, Role } from '@/shared/conversation'

export interface ExtractOptions {
  /**
   * 选择性导出（M7）：仅保留 `messageKey` 通过该断言的消息；省略 = 全部导出。
   * 断言在「逐屏滚动采集完、排序前」对每条消息的 key 调用，故对虚拟滚动的离屏消息同样生效。
   */
  keep?: (key: string) => boolean
  /** 是否抽取并包含模型思考过程 / 推理步骤 / Deep Research（M9）。默认 false。 */
  includeThinking?: boolean
}

/**
 * 平台适配器：把当前页面的 DOM 抽取为统一 ConversationModel。
 * 每个平台一个实现，导出层对其无感知（解耦红线）。
 */
export interface DOMAdapter {
  readonly platform: Platform
  /**
   * 选中所有消息节点（user/assistant 混合）的 CSS 选择器。
   * 选择性导出 UI 据此枚举【与 extract 同一批】消息元素、用同一 `messageKey` 对齐选中态。
   */
  readonly messageSelector: string
  /** 当前页面是否是一个可抽取的对话页（best-effort）。 */
  canExtract(): boolean
  /** 判定某消息节点的角色（须与 extract 内部所用一致，保证 messageKey 对齐）。 */
  roleOf(el: HTMLElement): Role
  /** 抽取整段对话。异步：可能需要逐屏滚动以挂载虚拟滚动卸载掉的消息。 */
  extract(opts?: ExtractOptions): Promise<Conversation>
}
