// Google Docs 一键上传（M15）。SW 跑：chrome.identity 取 OAuth token → Drive API multipart 上传
// .docx 并指定目标 mimeType=google-apps.document → Drive 上传即自动转为原生 Google 文档。
// 最小权限 scope: drive.file（仅本应用创建/打开的文件）。隐私：扩展→用户自己的 Drive 直连，不经我方服务器。

const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink'
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** 是否已在 manifest 配了 OAuth client_id（未配则功能不可用，UI 提示）。 */
export function isGoogleConfigured(): boolean {
  try {
    return Boolean(chrome.runtime.getManifest().oauth2?.client_id)
  } catch {
    return false
  }
}

/** 取 Google OAuth access token（interactive=true 弹同意框）。 */
export function getAuthToken(interactive: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      chrome.identity.getAuthToken({ interactive }, (token) => {
        const err = chrome.runtime.lastError
        if (err || !token) reject(new Error(err?.message || 'Google 授权失败或被取消'))
        else resolve(token as string)
      })
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)))
    }
  })
}

/** 授权失效时移除缓存 token（下次重新授权）。 */
export function removeCachedToken(token: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      chrome.identity.removeCachedAuthToken({ token }, () => resolve())
    } catch {
      resolve()
    }
  })
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

/**
 * 上传 .docx 字节（base64）到用户 Drive 并转为 Google 文档；返回可打开的 webViewLink。
 * 401 时清缓存 token + 重新授权重试一次。
 */
export async function uploadDocxAsGoogleDoc(name: string, docxB64: string): Promise<string> {
  const bytes = base64ToBytes(docxB64)
  const metadata = { name: name || 'AI 对话', mimeType: 'application/vnd.google-apps.document' }
  const boundary = `aichatsnapper-${bytes.length.toString(36)}-boundary`
  const body = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: ${DOCX_MIME}\r\n\r\n`,
      bytes as BlobPart,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` },
  )

  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await getAuthToken(attempt === 0)
    const res = await fetch(DRIVE_UPLOAD, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body })
    if (res.status === 401 && attempt === 0) {
      await removeCachedToken(token)
      continue // 重新授权重试
    }
    const json = (await res.json().catch(() => ({}))) as { id?: string; webViewLink?: string; error?: { message?: string } }
    if (!res.ok) throw new Error(json.error?.message || `Google Drive ${res.status}`)
    return json.webViewLink || `https://docs.google.com/document/d/${json.id}/edit`
  }
  throw new Error('Google 授权失效，请重试')
}
