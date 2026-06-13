// 序列化器共享小工具。角色/平台标签已接入导出层 i18n（export-i18n.ts，按 LocaleCode 取）。
// 两者均带 locale 默认 'en'：序列化器/builder 显式传当前语言；filename(buildBase) 等不传则用英文/罗马名（文件名安全）。
export { roleLabel, platformName } from '@/shared/export-i18n'
