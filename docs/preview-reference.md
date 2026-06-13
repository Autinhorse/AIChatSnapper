# 预览页文案参考（10 语）— Preview page reference

> 自动生成，请勿手改。数据源：`src/shared/i18n/messages.ts`。改了插件文案后运行 `node scripts/gen-settings-doc.mjs` 重新生成。
> 用途：做官网 howTo 时对照本文件，确保网页说明与插件界面一字不差。
> 界面源码：`src/preview/App.vue`。区块顺序与页面从上到下一致。

插值变量含义：`{n}/{m}` 数量、`{file}` 文件名、`{name}` Notion 工作区名、`{title}` 标题、`{hosts}` 图片域名。

> 预览页是点弹窗「预览编辑」后打开的整页：左侧编辑元数据、右侧只读预览。导出前可改标题/前言/时间戳/文件名/格式。

## ① 标题 Header

### `preview.title` — 页面标题（导出预览）

| 语言 | 文案 |
| --- | --- |
| English (en) | Export preview |
| 简体中文 (zh) | 导出预览 |
| العربية (ar) | معاينة التصدير |
| 日本語 (ja) | 書き出しプレビュー |
| 한국어 (ko) | 내보내기 미리보기 |
| Español (es) | Vista previa de exportación |
| Français (fr) | Aperçu de l’export |
| Deutsch (de) | Export-Vorschau |
| Português (pt) | Pré-visualização da exportação |
| Русский (ru) | Предпросмотр экспорта |

## ② 元数据编辑 Metadata editor

### `preview.editTitle` — 字段标签（标题）

| 语言 | 文案 |
| --- | --- |
| English (en) | Title |
| 简体中文 (zh) | 标题 |
| العربية (ar) | العنوان |
| 日本語 (ja) | タイトル |
| 한국어 (ko) | 제목 |
| Español (es) | Título |
| Français (fr) | Titre |
| Deutsch (de) | Titel |
| Português (pt) | Título |
| Русский (ru) | Заголовок |

### `preview.preface` — 字段标签（前言，可选，正文前显示）

| 语言 | 文案 |
| --- | --- |
| English (en) | Preface (optional, shown before content) |
| 简体中文 (zh) | 前言（可选，导出正文前显示） |
| العربية (ar) | تمهيد (اختياري، يظهر قبل المحتوى) |
| 日本語 (ja) | 前書き（任意・本文の前に表示） |
| 한국어 (ko) | 머리말(선택, 본문 앞에 표시) |
| Español (es) | Prólogo (opcional, se muestra antes del contenido) |
| Français (fr) | Préface (facultatif, affichée avant le contenu) |
| Deutsch (de) | Vorwort (optional, vor dem Inhalt angezeigt) |
| Português (pt) | Prefácio (opcional, exibido antes do conteúdo) |
| Русский (ru) | Предисловие (необязательно, перед содержимым) |

### `preview.timestamp` — 字段标签（时间戳，datetime-local）

| 语言 | 文案 |
| --- | --- |
| English (en) | Timestamp |
| 简体中文 (zh) | 时间戳 |
| العربية (ar) | الطابع الزمني |
| 日本語 (ja) | タイムスタンプ |
| 한국어 (ko) | 타임스탬프 |
| Español (es) | Marca de tiempo |
| Français (fr) | Horodatage |
| Deutsch (de) | Zeitstempel |
| Português (pt) | Carimbo de data/hora |
| Русский (ru) | Отметка времени |

### `preview.filename` — 字段标签（文件名，后接 .扩展名）

| 语言 | 文案 |
| --- | --- |
| English (en) | Filename |
| 简体中文 (zh) | 文件名 |
| العربية (ar) | اسم الملف |
| 日本語 (ja) | ファイル名 |
| 한국어 (ko) | 파일 이름 |
| Español (es) | Nombre de archivo |
| Français (fr) | Nom de fichier |
| Deutsch (de) | Dateiname |
| Português (pt) | Nome do arquivo |
| Русский (ru) | Имя файла |

### `preview.format` — 字段标签（格式）

| 语言 | 文案 |
| --- | --- |
| English (en) | Format |
| 简体中文 (zh) | 格式 |
| العربية (ar) | الصيغة |
| 日本語 (ja) | 形式 |
| 한국어 (ko) | 형식 |
| Español (es) | Formato |
| Français (fr) | Format |
| Deutsch (de) | Format |
| Português (pt) | Formato |
| Русский (ru) | Формат |

- 📌 格式按钮为硬编码、不翻译：PDF / Word / PNG / Markdown / TXT / JSON（此处用「Markdown」全称，与弹窗的「MD」缩写不同）。

## ③ 导出与状态 Export & states

### `preview.exportBtn` — 导出按钮

| 语言 | 文案 |
| --- | --- |
| English (en) | Export |
| 简体中文 (zh) | 导出 |
| العربية (ar) | تصدير |
| 日本語 (ja) | 書き出す |
| 한국어 (ko) | 내보내기 |
| Español (es) | Exportar |
| Français (fr) | Exporter |
| Deutsch (de) | Exportieren |
| Português (pt) | Exportar |
| Русский (ru) | Экспорт |

### `common.exporting` — 导出进行中（按钮文字临时替换）

| 语言 | 文案 |
| --- | --- |
| English (en) | Exporting… |
| 简体中文 (zh) | 导出中… |
| العربية (ar) | جارٍ التصدير… |
| 日本語 (ja) | 書き出し中… |
| 한국어 (ko) | 내보내는 중… |
| Español (es) | Exportando… |
| Français (fr) | Exportation… |
| Deutsch (de) | Exportieren… |
| Português (pt) | Exportando… |
| Русский (ru) | Экспорт… |

### `preview.loading` — 加载中占位

| 语言 | 文案 |
| --- | --- |
| English (en) | Loading… |
| 简体中文 (zh) | 加载中… |
| العربية (ar) | جارٍ التحميل… |
| 日本語 (ja) | 読み込み中… |
| 한국어 (ko) | 불러오는 중… |
| Español (es) | Cargando… |
| Français (fr) | Chargement… |
| Deutsch (de) | Laden… |
| Português (pt) | Carregando… |
| Русский (ru) | Загрузка… |

### `preview.notFound` — 无可预览对话提示

| 语言 | 文案 |
| --- | --- |
| English (en) | No conversation to preview (start again from the popup) |
| 简体中文 (zh) | 未找到待预览的对话（请从扩展弹窗重新发起） |
| العربية (ar) | لا توجد محادثة للمعاينة (ابدأ من جديد من النافذة المنبثقة) |
| 日本語 (ja) | プレビューする会話がありません（ポップアップからやり直してください） |
| 한국어 (ko) | 미리볼 대화가 없습니다(팝업에서 다시 시작하세요) |
| Español (es) | No hay conversación para previsualizar (vuelve a empezar desde la ventana emergente) |
| Français (fr) | Aucune conversation à prévisualiser (recommencez depuis la fenêtre) |
| Deutsch (de) | Keine Unterhaltung zur Vorschau (vom Popup neu starten) |
| Português (pt) | Nenhuma conversa para pré-visualizar (comece de novo pela janela) |
| Русский (ru) | Нет разговора для предпросмотра (начните снова из всплывающего окна) |

### `preview.loadFailed` — 预览加载失败

| 语言 | 文案 |
| --- | --- |
| English (en) | Failed to load preview |
| 简体中文 (zh) | 加载预览失败 |
| العربية (ar) | فشل تحميل المعاينة |
| 日本語 (ja) | プレビューの読み込みに失敗しました |
| 한국어 (ko) | 미리보기 불러오기 실패 |
| Español (es) | No se pudo cargar la vista previa |
| Français (fr) | Échec du chargement de l’aperçu |
| Deutsch (de) | Vorschau konnte nicht geladen werden |
| Português (pt) | Falha ao carregar a pré-visualização |
| Русский (ru) | Не удалось загрузить предпросмотр |

### `preview.exportedTo` — 导出成功（→ {file}）

| 语言 | 文案 |
| --- | --- |
| English (en) | Exported → {file} |
| 简体中文 (zh) | 已导出 → {file} |
| العربية (ar) | تم التصدير ← {file} |
| 日本語 (ja) | 書き出しました → {file} |
| 한국어 (ko) | 내보냈습니다 → {file} |
| Español (es) | Exportado → {file} |
| Français (fr) | Exporté → {file} |
| Deutsch (de) | Exportiert → {file} |
| Português (pt) | Exportado → {file} |
| Русский (ru) | Экспортировано → {file} |

### `common.arabicPdfUnsupported` — 错误（阿语暂不支持 PDF）

| 语言 | 文案 |
| --- | --- |
| English (en) | Arabic conversations aren’t supported for PDF yet — please use Word or Markdown. |
| 简体中文 (zh) | 阿拉伯语对话暂不支持 PDF 导出，请改用 Word 或 Markdown。 |
| العربية (ar) | تصدير المحادثات العربية إلى PDF غير مدعوم بعد — يرجى استخدام Word أو Markdown. |
| 日本語 (ja) | アラビア語の会話はまだ PDF に対応していません。Word または Markdown をご利用ください。 |
| 한국어 (ko) | 아랍어 대화는 아직 PDF를 지원하지 않습니다. Word 또는 Markdown을 사용하세요. |
| Español (es) | Las conversaciones en árabe aún no se admiten en PDF: usa Word o Markdown. |
| Français (fr) | Les conversations en arabe ne sont pas encore prises en charge en PDF — utilisez Word ou Markdown. |
| Deutsch (de) | Arabische Unterhaltungen werden für PDF noch nicht unterstützt – bitte Word oder Markdown verwenden. |
| Português (pt) | Conversas em árabe ainda não têm suporte em PDF — use Word ou Markdown. |
| Русский (ru) | Экспорт арабских диалогов в PDF пока не поддерживается — используйте Word или Markdown. |
