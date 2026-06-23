// 导出历史（IndexedDB，纯本地）—— 1.5 跨平台合并导出的地基。
//
// 设计（见 memory/v1.5-cross-platform-merge-design.md）：
//  • 每次成功导出自动落一条「对话历史」；合并 = 历史页里多选若干条 → MergedConversation → 现有 Serializer。
//  • 存【完整 ConversationModel】（而非快照元数据），才能事后重新序列化合并。
//  • 用 IndexedDB 而非 chrome.storage.local：后者 ~10MB 会被长对话/内联图撑爆。
//  • 自包含：存的是导出时刻的对话（图片已内联为 data URL），故 CDN 签名 URL 过期/平台标签关闭后仍可重导。
//  • 隐私：纯本地，不破「零上传我方」承诺；但因默认留对话全文，UI（第 2 步）必须提供单条删除 + 一键清空。
//  • 流水账模型（v2，2026-06-24）：【每次导出都独立存一条，绝不去重/覆盖】。同对话导成 PDF/PNG/TXT
//    是三条；同内容同格式多次、选择性导出（同名同类型但内容不同）也各自留底，互不吞掉。
//    代价：条目增长快、易触 MAX_ENTRIES 淘汰；合并候选列表可能出现同内容多行（用户自负勾选）。
//
// 失败一律吞掉（仅 console.warn）——历史是增强功能，绝不能因落库失败而中断用户的导出主流程。

import type { Conversation, Platform } from './conversation'
import type { ExportFormat } from './serializers'

/** 导出目标：文件格式 + 联网集成目标（仅作历史里的显示提示，对合并无影响）。 */
export type ExportTarget = ExportFormat | 'notion' | 'gdocs'

export interface ConversationHistoryEntry {
  /** 每次导出生成的唯一 ID（流水账：不复用、不 upsert）。 */
  id: string
  /** 本次导出时刻（毫秒）。列表按此倒序。 */
  ts: number
  platform: Platform
  title: string
  url: string
  model?: string
  /** 消息数（列表展示用，免解析整段 conversation）。 */
  messageCount: number
  /** 本次导出的目标格式（显示提示徽标）。 */
  lastTarget: ExportTarget
  /**
   * 本条是否为「跨平台合并导出」的产物。合并文档自身已带章标题/TOC/system 分隔，
   * 不能再被当作普通对话二次合并（会双重包壳、章号错乱）→ 历史页据此打徽标并禁止其参与多选合并。
   */
  isMerged?: boolean
  /** 完整对话模型（合并时重新序列化的数据源）。 */
  conversation: Conversation
}

const DB_NAME = 'aichatsnapper-history'
const STORE = 'conversations'
// v2：流水账（不去重）。相比 v1 去掉了 `key` 唯一索引（否则同对话再导会撞唯一约束）。
const DB_VERSION = 2
/** 历史条目上限（按【每次导出】计）。流水账下增长更快 → 超出按 ts 淘汰最旧，防 IndexedDB 无限膨胀。 */
const MAX_ENTRIES = 200

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      const tx = req.transaction // 升级事务：拿已存在的 store 改索引
      let store: IDBObjectStore
      if (!db.objectStoreNames.contains(STORE)) {
        store = db.createObjectStore(STORE, { keyPath: 'id' })
        store.createIndex('ts', 'ts') // 时间排序 + 淘汰
      } else {
        store = tx!.objectStore(STORE)
      }
      // v1→v2：流水账不再按 key 去重 → 删唯一索引（旧条目数据保留，仅当普通历史项）。
      if (store.indexNames.contains('key')) store.deleteIndex('key')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

// IndexedDB 事务在「无挂起请求的微任务间隙」会自动提交，跨 await 续用同一 tx 易触发
// TransactionInactiveError。故每个读/写各开独立事务（数据量小，竞态可忽略）。

async function putEntry(db: IDBDatabase, entry: ConversationHistoryEntry): Promise<void> {
  const tx = db.transaction(STORE, 'readwrite')
  tx.objectStore(STORE).put(entry)
  await txDone(tx)
}

/** 超过上限时按 ts 升序（最旧在前）淘汰多余条目。 */
async function prune(db: IDBDatabase): Promise<void> {
  const ro = db.transaction(STORE, 'readonly')
  const keys = (await reqToPromise(ro.objectStore(STORE).index('ts').getAllKeys())) as IDBValidKey[]
  if (keys.length <= MAX_ENTRIES) return
  const stale = keys.slice(0, keys.length - MAX_ENTRIES)
  const rw = db.transaction(STORE, 'readwrite')
  for (const k of stale) rw.objectStore(STORE).delete(k)
  await txDone(rw)
}

/**
 * 记录一次成功导出。【流水账：每次都新建独立条目，绝不复用 id、不去重、不覆盖】——
 * 同对话的不同格式、同格式多次、选择性导出（同名同类型但内容不同）一律各自留底。
 * 由 Service Worker 在导出成功后调用；失败仅告警、不抛。
 *
 * `opts.isMerged`：本次为合并产物时置 true（来自历史页多选合并）。
 */
export async function recordExport(
  conv: Conversation,
  target: ExportTarget,
  opts: { isMerged?: boolean } = {},
): Promise<void> {
  let db: IDBDatabase | undefined
  try {
    db = await openDb()
    const entry: ConversationHistoryEntry = {
      id: crypto.randomUUID(),
      ts: Date.now(),
      platform: conv.platform,
      title: conv.title,
      url: conv.url,
      model: conv.model,
      messageCount: conv.messages.length,
      lastTarget: target,
      isMerged: opts.isMerged || undefined, // 仅 true 时落字段，普通对话不写
      conversation: conv,
    }
    await putEntry(db, entry)
    await prune(db)
  } catch (e) {
    console.warn('[AIChatSnapper] recordExport 失败（已忽略）：', e)
  } finally {
    db?.close()
  }
}

/** 列出全部历史，最新在前。失败返回空数组。 */
export async function listHistory(): Promise<ConversationHistoryEntry[]> {
  let db: IDBDatabase | undefined
  try {
    db = await openDb()
    const tx = db.transaction(STORE, 'readonly')
    const all = (await reqToPromise(tx.objectStore(STORE).index('ts').getAll())) as ConversationHistoryEntry[]
    return all.reverse() // ts 索引升序 → 反转得最新在前
  } catch (e) {
    console.warn('[AIChatSnapper] listHistory 失败（已忽略）：', e)
    return []
  } finally {
    db?.close()
  }
}

/** 取单条（合并时按 id 拉完整 conversation）。 */
export async function getHistory(id: string): Promise<ConversationHistoryEntry | undefined> {
  let db: IDBDatabase | undefined
  try {
    db = await openDb()
    const tx = db.transaction(STORE, 'readonly')
    return (await reqToPromise(tx.objectStore(STORE).get(id))) as ConversationHistoryEntry | undefined
  } catch (e) {
    console.warn('[AIChatSnapper] getHistory 失败（已忽略）：', e)
    return undefined
  } finally {
    db?.close()
  }
}

/** 删单条。 */
export async function deleteHistory(id: string): Promise<void> {
  let db: IDBDatabase | undefined
  try {
    db = await openDb()
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    await txDone(tx)
  } catch (e) {
    console.warn('[AIChatSnapper] deleteHistory 失败（已忽略）：', e)
  } finally {
    db?.close()
  }
}

/** 清空全部历史（隐私：用户一键抹除本地留存的对话）。 */
export async function clearHistory(): Promise<void> {
  let db: IDBDatabase | undefined
  try {
    db = await openDb()
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).clear()
    await txDone(tx)
  } catch (e) {
    console.warn('[AIChatSnapper] clearHistory 失败（已忽略）：', e)
  } finally {
    db?.close()
  }
}
