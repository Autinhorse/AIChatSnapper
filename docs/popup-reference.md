# 弹窗文案参考（10 语）— Popup reference

> 自动生成，请勿手改。数据源：`src/shared/i18n/messages.ts`。改了插件文案后运行 `node scripts/gen-settings-doc.mjs` 重新生成。
> 用途：做官网 howTo 时对照本文件，确保网页说明与插件界面一字不差。
> 界面源码：`src/popup/App.vue`。区块顺序与页面从上到下一致。

插值变量含义：`{n}/{m}` 数量、`{file}` 文件名、`{name}` Notion 工作区名、`{title}` 标题、`{hosts}` 图片域名。

> 弹窗是点击工具栏图标后的主面板（深色 320px）。顶部标题「AI Chat Snapper」+ 版本号为硬编码，不翻译。

## ① 顶部 Header

### `common.tagline` — 副标题（显示为「v{版本} · {tagline}」）

| 语言 | 文案 |
| --- | --- |
| English (en) | Offline-first AI chat exporter |
| 简体中文 (zh) | 离线优先的 AI 对话导出 |
| العربية (ar) | مُصدِّر محادثات الذكاء الاصطناعي دون اتصال أولاً |
| 日本語 (ja) | オフライン優先の AI チャット書き出し |
| 한국어 (ko) | 오프라인 우선 AI 대화 내보내기 |
| Español (es) | Exportador de chats de IA, sin conexión primero |
| Français (fr) | Exportateur de discussions IA, hors ligne d’abord |
| Deutsch (de) | Offline-first KI-Chat-Export |
| Português (pt) | Exportador de conversas de IA, offline em primeiro lugar |
| Русский (ru) | Экспорт ИИ-чатов с приоритетом офлайна |

- 📌 主标题「AI Chat Snapper」与版本号「v0.x.x」硬编码，不翻译。

## ② 平台状态 Platform status

### `popup.currentPlatform` — 标签（当前平台）

| 语言 | 文案 |
| --- | --- |
| English (en) | Current platform |
| 简体中文 (zh) | 当前平台 |
| العربية (ar) | المنصة الحالية |
| 日本語 (ja) | 現在のプラットフォーム |
| 한국어 (ko) | 현재 플랫폼 |
| Español (es) | Plataforma actual |
| Français (fr) | Plateforme actuelle |
| Deutsch (de) | Aktuelle Plattform |
| Português (pt) | Plataforma atual |
| Русский (ru) | Текущая платформа |

### `popup.detecting` — 检测中占位

| 语言 | 文案 |
| --- | --- |
| English (en) | Detecting… |
| 简体中文 (zh) | 检测中… |
| العربية (ar) | جارٍ الكشف… |
| 日本語 (ja) | 検出中… |
| 한국어 (ko) | 감지 중… |
| Español (es) | Detectando… |
| Français (fr) | Détection… |
| Deutsch (de) | Erkennen… |
| Português (pt) | Detectando… |
| Русский (ru) | Определение… |

### `common.platformUnknown` — 未识别平台时显示

| 语言 | 文案 |
| --- | --- |
| English (en) | Unknown platform |
| 简体中文 (zh) | 未识别平台 |
| العربية (ar) | منصة غير معروفة |
| 日本語 (ja) | 不明なプラットフォーム |
| 한국어 (ko) | 알 수 없는 플랫폼 |
| Español (es) | Plataforma desconocida |
| Français (fr) | Plateforme inconnue |
| Deutsch (de) | Unbekannte Plattform |
| Português (pt) | Plataforma desconhecida |
| Русский (ru) | Неизвестная платформа |

### `popup.notSupportedPage` — 非支持页面提示

| 语言 | 文案 |
| --- | --- |
| English (en) | Not a supported AI platform page |
| 简体中文 (zh) | 当前不是受支持的 AI 平台页面 |
| العربية (ar) | هذه ليست صفحة منصة ذكاء اصطناعي مدعومة |
| 日本語 (ja) | 対応している AI プラットフォームのページではありません |
| 한국어 (ko) | 지원되는 AI 플랫폼 페이지가 아닙니다 |
| Español (es) | No es una página de plataforma de IA compatible |
| Français (fr) | Ce n’est pas une page de plateforme IA prise en charge |
| Deutsch (de) | Keine unterstützte KI-Plattform-Seite |
| Português (pt) | Não é uma página de plataforma de IA compatível |
| Русский (ru) | Это не поддерживаемая страница ИИ-платформы |

- 📌 已识别平台名为硬编码、不翻译：ChatGPT / Claude / Gemini / DeepSeek / Grok / Perplexity / 豆包 / Kimi / Mistral / 通义千问。

## ③ 格式选择 Format buttons

- 📌 ⚠ 弹窗格式按钮用缩写、不翻译：PDF / Word / PNG / MD / TXT / JSON（注意此处是「MD」，设置页与预览页是「Markdown」全称）。

## ④ 操作按钮 Action buttons

### `popup.exportAll` — 主按钮（导出整段对话）

| 语言 | 文案 |
| --- | --- |
| English (en) | Export the whole conversation |
| 简体中文 (zh) | 一键导出全部对话 |
| العربية (ar) | تصدير المحادثة كاملةً |
| 日本語 (ja) | 会話全体を書き出す |
| 한국어 (ko) | 전체 대화 내보내기 |
| Español (es) | Exportar toda la conversación |
| Français (fr) | Exporter toute la conversation |
| Deutsch (de) | Gesamte Unterhaltung exportieren |
| Português (pt) | Exportar a conversa inteira |
| Русский (ru) | Экспортировать весь разговор |

### `common.exporting` — 导出进行中（按钮文字临时替换为此）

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

### `popup.previewExport` — 按钮（导出前预览编辑）

| 语言 | 文案 |
| --- | --- |
| English (en) | Preview & edit before export |
| 简体中文 (zh) | 预览并编辑后导出 |
| العربية (ar) | معاينة وتحرير قبل التصدير |
| 日本語 (ja) | プレビューして編集後に書き出す |
| 한국어 (ko) | 미리 보고 편집 후 내보내기 |
| Español (es) | Previsualizar y editar antes de exportar |
| Français (fr) | Aperçu et édition avant export |
| Deutsch (de) | Vorschau & Bearbeiten vor Export |
| Português (pt) | Pré-visualizar e editar antes de exportar |
| Русский (ru) | Предпросмотр и правка перед экспортом |

### `popup.selectiveExport` — 按钮（选择性导出/挑消息）

| 语言 | 文案 |
| --- | --- |
| English (en) | Selective export (pick messages) |
| 简体中文 (zh) | 选择导出（勾选部分消息） |
| العربية (ar) | تصدير انتقائي (اختر الرسائل) |
| 日本語 (ja) | 選択して書き出す（メッセージを選択） |
| 한국어 (ko) | 선택 내보내기(메시지 선택) |
| Español (es) | Exportación selectiva (elige mensajes) |
| Français (fr) | Export sélectif (choisir des messages) |
| Deutsch (de) | Selektiver Export (Nachrichten wählen) |
| Português (pt) | Exportação seletiva (escolher mensagens) |
| Русский (ru) | Выборочный экспорт (выбрать сообщения) |

### `notion.exportTo` — 按钮（导出到 Notion，仅配置后显示）

| 语言 | 文案 |
| --- | --- |
| English (en) | Export to Notion |
| 简体中文 (zh) | 导出到 Notion |
| العربية (ar) | تصدير إلى Notion |
| 日本語 (ja) | Notion に書き出す |
| 한국어 (ko) | Notion으로 내보내기 |
| Español (es) | Exportar a Notion |
| Français (fr) | Exporter vers Notion |
| Deutsch (de) | Nach Notion exportieren |
| Português (pt) | Exportar para o Notion |
| Русский (ru) | Экспорт в Notion |

### `gdocs.exportTo` — 按钮（导出到 Google Docs）

| 语言 | 文案 |
| --- | --- |
| English (en) | Export to Google Docs |
| 简体中文 (zh) | 导出到 Google Docs |
| العربية (ar) | تصدير إلى Google Docs |
| 日本語 (ja) | Google Docs に書き出す |
| 한국어 (ko) | Google Docs로 내보내기 |
| Español (es) | Exportar a Google Docs |
| Français (fr) | Exporter vers Google Docs |
| Deutsch (de) | Nach Google Docs exportieren |
| Português (pt) | Exportar para o Google Docs |
| Русский (ru) | Экспорт в Google Docs |

### `obsidian.exportTo` — 按钮（导出到 Obsidian）

| 语言 | 文案 |
| --- | --- |
| English (en) | Export to Obsidian |
| 简体中文 (zh) | 导出到 Obsidian |
| العربية (ar) | تصدير إلى Obsidian |
| 日本語 (ja) | Obsidian に書き出す |
| 한국어 (ko) | Obsidian으로 내보내기 |
| Español (es) | Exportar a Obsidian |
| Français (fr) | Exporter vers Obsidian |
| Deutsch (de) | Nach Obsidian exportieren |
| Português (pt) | Exportar para o Obsidian |
| Русский (ru) | Экспорт в Obsidian |

### `common.redetect` — 链接（重新检测）

| 语言 | 文案 |
| --- | --- |
| English (en) | Re-detect |
| 简体中文 (zh) | 重新检测 |
| العربية (ar) | إعادة الكشف |
| 日本語 (ja) | 再検出 |
| 한국어 (ko) | 다시 감지 |
| Español (es) | Volver a detectar |
| Français (fr) | Détecter à nouveau |
| Deutsch (de) | Erneut erkennen |
| Português (pt) | Detectar novamente |
| Русский (ru) | Определить снова |

### `common.settings` — 链接（设置）

| 语言 | 文案 |
| --- | --- |
| English (en) | Settings |
| 简体中文 (zh) | 设置 |
| العربية (ar) | الإعدادات |
| 日本語 (ja) | 設定 |
| 한국어 (ko) | 설정 |
| Español (es) | Ajustes |
| Français (fr) | Paramètres |
| Deutsch (de) | Einstellungen |
| Português (pt) | Configurações |
| Русский (ru) | Настройки |

### `feedback.suggest` — 底栏链接（建议功能）

| 语言 | 文案 |
| --- | --- |
| English (en) | 💡 Suggest a feature |
| 简体中文 (zh) | 💡 提个功能建议 |
| العربية (ar) | 💡 اقترح ميزة |
| 日本語 (ja) | 💡 機能を提案 |
| 한국어 (ko) | 💡 기능 제안 |
| Español (es) | 💡 Sugerir una función |
| Français (fr) | 💡 Proposer une fonctionnalité |
| Deutsch (de) | 💡 Funktion vorschlagen |
| Português (pt) | 💡 Sugerir um recurso |
| Русский (ru) | 💡 Предложить функцию |

### `feedback.reportBug` — 底栏链接（报告问题）

| 语言 | 文案 |
| --- | --- |
| English (en) | 🐛 Report a problem |
| 简体中文 (zh) | 🐛 报告问题 |
| العربية (ar) | 🐛 الإبلاغ عن مشكلة |
| 日本語 (ja) | 🐛 問題を報告 |
| 한국어 (ko) | 🐛 문제 신고 |
| Español (es) | 🐛 Informar de un problema |
| Français (fr) | 🐛 Signaler un problème |
| Deutsch (de) | 🐛 Problem melden |
| Português (pt) | 🐛 Relatar um problema |
| Русский (ru) | 🐛 Сообщить о проблеме |

## ⑤ 图片权限预说明弹框 Image-permission prime

### `popup.imagePermTitle` — 弹框标题

| 语言 | 文案 |
| --- | --- |
| English (en) | Include images in your export |
| 简体中文 (zh) | 导出对话中的图片 |
| العربية (ar) | تضمين الصور في التصدير |
| 日本語 (ja) | 会話の画像をエクスポートに含める |
| 한국어 (ko) | 내보내기에 이미지 포함 |
| Español (es) | Incluir imágenes en la exportación |
| Français (fr) | Inclure les images dans l’export |
| Deutsch (de) | Bilder in den Export einbeziehen |
| Português (pt) | Incluir imagens na exportação |
| Русский (ru) | Включить изображения в экспорт |

### `popup.imagePermBody` — 弹框正文（{hosts} 为图片域名）

| 语言 | 文案 |
| --- | --- |
| English (en) | To export the images in this conversation, the extension needs access to the image host(s): {hosts}. If you decline, images are replaced with placeholder text — all text still exports normally. |
| 简体中文 (zh) | 为了导出本页对话中的图片，扩展需要访问图片所在域名：{hosts}。若拒绝，图片将以占位文字替代，文本内容不受影响、可正常导出。 |
| العربية (ar) | لتصدير صور هذه المحادثة، يحتاج الامتداد إلى الوصول إلى مضيف الصور: {hosts}. إذا رفضت، تُستبدل الصور بنص بديل — ويظل كل النص يُصدَّر بشكل طبيعي. |
| 日本語 (ja) | この会話の画像をエクスポートするには、画像のホスト（{hosts}）へのアクセスが必要です。拒否した場合、画像はプレースホルダーのテキストに置き換えられますが、テキストは通常どおりエクスポートされます。 |
| 한국어 (ko) | 이 대화의 이미지를 내보내려면 이미지 호스트({hosts})에 대한 접근 권한이 필요합니다. 거부하면 이미지는 자리표시자 텍스트로 대체되지만 모든 텍스트는 정상적으로 내보내집니다. |
| Español (es) | Para exportar las imágenes de esta conversación, la extensión necesita acceso al host de imágenes: {hosts}. Si lo rechazas, las imágenes se sustituyen por texto de marcador de posición, pero todo el texto se exporta con normalidad. |
| Français (fr) | Pour exporter les images de cette conversation, l’extension doit accéder à l’hôte des images : {hosts}. Si vous refusez, les images sont remplacées par un texte indicatif, mais tout le texte est exporté normalement. |
| Deutsch (de) | Um die Bilder dieser Unterhaltung zu exportieren, benötigt die Erweiterung Zugriff auf den Bild-Host: {hosts}. Wenn du ablehnst, werden Bilder durch Platzhaltertext ersetzt – der gesamte Text wird weiterhin normal exportiert. |
| Português (pt) | Para exportar as imagens desta conversa, a extensão precisa de acesso ao host das imagens: {hosts}. Se você recusar, as imagens são substituídas por texto de espaço reservado, mas todo o texto continua sendo exportado normalmente. |
| Русский (ru) | Чтобы экспортировать изображения из этого разговора, расширению нужен доступ к хосту изображений: {hosts}. Если вы откажете, изображения будут заменены текстом-заполнителем, но весь текст экспортируется как обычно. |

### `popup.imagePermContinue` — 按钮（允许并继续）

| 语言 | 文案 |
| --- | --- |
| English (en) | Allow & continue |
| 简体中文 (zh) | 允许并继续 |
| العربية (ar) | السماح والمتابعة |
| 日本語 (ja) | 許可して続行 |
| 한국어 (ko) | 허용하고 계속 |
| Español (es) | Permitir y continuar |
| Français (fr) | Autoriser et continuer |
| Deutsch (de) | Erlauben und fortfahren |
| Português (pt) | Permitir e continuar |
| Русский (ru) | Разрешить и продолжить |

### `popup.imagePermSkip` — 按钮（跳过图片，仅文本）

| 语言 | 文案 |
| --- | --- |
| English (en) | Skip images (text only) |
| 简体中文 (zh) | 跳过图片（仅导出文本） |
| العربية (ar) | تخطّي الصور (النص فقط) |
| 日本語 (ja) | 画像をスキップ（テキストのみ） |
| 한국어 (ko) | 이미지 건너뛰기(텍스트만) |
| Español (es) | Omitir imágenes (solo texto) |
| Français (fr) | Ignorer les images (texte seul) |
| Deutsch (de) | Bilder überspringen (nur Text) |
| Português (pt) | Pular imagens (somente texto) |
| Русский (ru) | Пропустить изображения (только текст) |

## ⑥ 结果 / 错误提示 Status messages

### `popup.exportedMessages` — 成功（导出 {n} 条 → {file}）

| 语言 | 文案 |
| --- | --- |
| English (en) | Exported {n} messages → {file} |
| 简体中文 (zh) | 已导出 {n} 条消息 → {file} |
| العربية (ar) | تم تصدير {n} رسالة ← {file} |
| 日本語 (ja) | {n} 件のメッセージを書き出しました → {file} |
| 한국어 (ko) | {n}개의 메시지를 내보냈습니다 → {file} |
| Español (es) | Se exportaron {n} mensajes → {file} |
| Français (fr) | {n} messages exportés → {file} |
| Deutsch (de) | {n} Nachrichten exportiert → {file} |
| Português (pt) | {n} mensagens exportadas → {file} |
| Русский (ru) | Экспортировано {n} сообщений → {file} |

### `popup.copyDiagnostics` — 抽取失败时的「复制诊断」按钮

| 语言 | 文案 |
| --- | --- |
| English (en) | Copy diagnostics to help us improve (anonymized) |
| 简体中文 (zh) | 复制诊断信息帮助改进（已匿名） |
| العربية (ar) | انسخ معلومات التشخيص لمساعدتنا على التحسين (مجهولة الهوية) |
| 日本語 (ja) | 改善のため診断情報をコピー（匿名化済み） |
| 한국어 (ko) | 개선을 돕기 위해 진단 정보 복사(익명화됨) |
| Español (es) | Copiar diagnóstico para ayudarnos a mejorar (anonimizado) |
| Français (fr) | Copier le diagnostic pour nous aider à améliorer (anonymisé) |
| Deutsch (de) | Diagnose kopieren, um uns zu helfen (anonymisiert) |
| Português (pt) | Copiar diagnóstico para ajudar a melhorar (anonimizado) |
| Русский (ru) | Скопировать диагностику, чтобы помочь нам (анонимно) |

### `popup.noMessages` — 错误（未找到消息）

| 语言 | 文案 |
| --- | --- |
| English (en) | No messages found (the site layout may have changed) |
| 简体中文 (zh) | 未找到对话消息（可能是平台改版导致解析失效） |
| العربية (ar) | لم يُعثر على رسائل (قد يكون تخطيط الموقع قد تغيّر) |
| 日本語 (ja) | メッセージが見つかりません（サイトの構成が変わった可能性があります） |
| 한국어 (ko) | 메시지를 찾을 수 없습니다(사이트 구조가 바뀌었을 수 있음) |
| Español (es) | No se encontraron mensajes (el sitio pudo haber cambiado) |
| Français (fr) | Aucun message trouvé (la mise en page du site a pu changer) |
| Deutsch (de) | Keine Nachrichten gefunden (das Seitenlayout hat sich evtl. geändert) |
| Português (pt) | Nenhuma mensagem encontrada (o layout do site pode ter mudado) |
| Русский (ru) | Сообщения не найдены (вёрстка сайта могла измениться) |

### `popup.extractFailed` — 错误（抽取失败）

| 语言 | 文案 |
| --- | --- |
| English (en) | Extraction failed |
| 简体中文 (zh) | 抽取失败 |
| العربية (ar) | فشل الاستخراج |
| 日本語 (ja) | 抽出に失敗しました |
| 한국어 (ko) | 추출 실패 |
| Español (es) | Error al extraer |
| Français (fr) | Échec de l’extraction |
| Deutsch (de) | Extraktion fehlgeschlagen |
| Português (pt) | Falha na extração |
| Русский (ru) | Ошибка извлечения |

### `popup.exportFailed` — 错误（导出失败）

| 语言 | 文案 |
| --- | --- |
| English (en) | Export failed |
| 简体中文 (zh) | 导出失败 |
| العربية (ar) | فشل التصدير |
| 日本語 (ja) | 書き出しに失敗しました |
| 한국어 (ko) | 내보내기 실패 |
| Español (es) | Error al exportar |
| Français (fr) | Échec de l’export |
| Deutsch (de) | Export fehlgeschlagen |
| Português (pt) | Falha na exportação |
| Русский (ru) | Ошибка экспорта |

### `popup.selectionModeFailed` — 错误（无法进入选择模式）

| 语言 | 文案 |
| --- | --- |
| English (en) | Could not enter selection mode |
| 简体中文 (zh) | 无法进入选择模式 |
| العربية (ar) | تعذّر الدخول إلى وضع التحديد |
| 日本語 (ja) | 選択モードに入れませんでした |
| 한국어 (ko) | 선택 모드로 들어갈 수 없습니다 |
| Español (es) | No se pudo entrar en el modo de selección |
| Français (fr) | Impossible d’entrer en mode sélection |
| Deutsch (de) | Auswahlmodus konnte nicht gestartet werden |
| Português (pt) | Não foi possível entrar no modo de seleção |
| Русский (ru) | Не удалось войти в режим выбора |

### `popup.diagCopied` — 诊断已复制

| 语言 | 文案 |
| --- | --- |
| English (en) | Diagnostics (anonymized, no chat content) copied — please paste it to us |
| 简体中文 (zh) | 诊断信息（已匿名、无对话正文）已复制，请粘贴反馈给我们 |
| العربية (ar) | تم نسخ معلومات التشخيص (مجهولة، دون محتوى المحادثة) — يرجى لصقها لنا |
| 日本語 (ja) | 診断情報（匿名・会話本文なし）をコピーしました。貼り付けてお送りください |
| 한국어 (ko) | 진단 정보(익명, 대화 내용 없음)를 복사했습니다. 붙여넣어 보내 주세요 |
| Español (es) | Diagnóstico (anónimo, sin contenido del chat) copiado: pégalo y envíanoslo |
| Français (fr) | Diagnostic (anonyme, sans contenu) copié — collez-le et envoyez-le-nous |
| Deutsch (de) | Diagnose (anonym, ohne Chatinhalt) kopiert – bitte einfügen und an uns senden |
| Português (pt) | Diagnóstico (anônimo, sem conteúdo) copiado — cole e envie para nós |
| Русский (ru) | Диагностика (анонимно, без содержимого) скопирована — вставьте и пришлите нам |

### `popup.diagDownloaded` — 诊断已下载

| 语言 | 文案 |
| --- | --- |
| English (en) | Diagnostics file downloaded (anonymized, no chat content) |
| 简体中文 (zh) | 已下载诊断文件（已匿名、无对话正文） |
| العربية (ar) | تم تنزيل ملف التشخيص (مجهول، دون محتوى المحادثة) |
| 日本語 (ja) | 診断ファイルをダウンロードしました（匿名・会話本文なし） |
| 한국어 (ko) | 진단 파일을 다운로드했습니다(익명, 대화 내용 없음) |
| Español (es) | Archivo de diagnóstico descargado (anónimo, sin contenido del chat) |
| Français (fr) | Fichier de diagnostic téléchargé (anonyme, sans contenu) |
| Deutsch (de) | Diagnosedatei heruntergeladen (anonym, ohne Chatinhalt) |
| Português (pt) | Arquivo de diagnóstico baixado (anônimo, sem conteúdo) |
| Русский (ru) | Файл диагностики загружен (анонимно, без содержимого) |

### `popup.collectDiagFailed` — 诊断收集失败

| 语言 | 文案 |
| --- | --- |
| English (en) | Failed to collect diagnostics |
| 简体中文 (zh) | 收集诊断信息失败 |
| العربية (ar) | فشل جمع معلومات التشخيص |
| 日本語 (ja) | 診断情報の収集に失敗しました |
| 한국어 (ko) | 진단 정보 수집 실패 |
| Español (es) | No se pudo recopilar el diagnóstico |
| Français (fr) | Échec de la collecte du diagnostic |
| Deutsch (de) | Diagnose konnte nicht erfasst werden |
| Português (pt) | Falha ao coletar o diagnóstico |
| Русский (ru) | Не удалось собрать диагностику |

### `common.noActiveTab` — 错误（无活动标签页）

| 语言 | 文案 |
| --- | --- |
| English (en) | No active tab |
| 简体中文 (zh) | 无活动标签页 |
| العربية (ar) | لا توجد علامة تبويب نشطة |
| 日本語 (ja) | アクティブなタブがありません |
| 한국어 (ko) | 활성 탭이 없습니다 |
| Español (es) | No hay pestaña activa |
| Français (fr) | Aucun onglet actif |
| Deutsch (de) | Kein aktiver Tab |
| Português (pt) | Nenhuma aba ativa |
| Русский (ru) | Нет активной вкладки |

### `common.scriptNotReady` — 错误（页面脚本未就绪，需刷新）

| 语言 | 文案 |
| --- | --- |
| English (en) | Page script not ready (restricted page or just-updated extension) — reload the page and retry |
| 简体中文 (zh) | 页面脚本未就绪（可能是受限页面或刚更新扩展），请刷新页面后重试 |
| العربية (ar) | برنامج الصفحة غير جاهز (صفحة مقيّدة أو امتداد محدَّث حديثًا) — أعد تحميل الصفحة وحاول مجددًا |
| 日本語 (ja) | ページスクリプトが未準備です（制限ページ、または更新直後）。ページを再読み込みして再試行してください |
| 한국어 (ko) | 페이지 스크립트가 준비되지 않았습니다(제한된 페이지 또는 방금 업데이트됨). 페이지를 새로고침한 뒤 다시 시도하세요 |
| Español (es) | El script de la página no está listo (página restringida o extensión recién actualizada). Recarga la página e inténtalo de nuevo |
| Français (fr) | Le script de la page n’est pas prêt (page restreinte ou extension mise à jour). Rechargez la page et réessayez |
| Deutsch (de) | Seiten-Skript nicht bereit (eingeschränkte Seite oder gerade aktualisierte Erweiterung). Seite neu laden und erneut versuchen |
| Português (pt) | Script da página não está pronto (página restrita ou extensão recém-atualizada). Recarregue a página e tente novamente |
| Русский (ru) | Скрипт страницы не готов (ограниченная страница или только что обновлённое расширение). Перезагрузите страницу и повторите |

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

### `notion.exporting` — Notion 导出中

| 语言 | 文案 |
| --- | --- |
| English (en) | Writing to Notion… |
| 简体中文 (zh) | 正在写入 Notion… |
| العربية (ar) | جارٍ الكتابة إلى Notion… |
| 日本語 (ja) | Notion に書き込み中… |
| 한국어 (ko) | Notion에 기록 중… |
| Español (es) | Escribiendo en Notion… |
| Français (fr) | Écriture dans Notion… |
| Deutsch (de) | Schreibe nach Notion… |
| Português (pt) | Gravando no Notion… |
| Русский (ru) | Запись в Notion… |

### `notion.exported` — Notion 导出成功（后接 → URL）

| 语言 | 文案 |
| --- | --- |
| English (en) | Saved to Notion |
| 简体中文 (zh) | 已写入 Notion |
| العربية (ar) | تم الحفظ في Notion |
| 日本語 (ja) | Notion に保存しました |
| 한국어 (ko) | Notion에 저장됨 |
| Español (es) | Guardado en Notion |
| Français (fr) | Enregistré dans Notion |
| Deutsch (de) | In Notion gespeichert |
| Português (pt) | Salvo no Notion |
| Русский (ru) | Сохранено в Notion |

### `notion.notConfigured` — Notion 未配置提示

| 语言 | 文案 |
| --- | --- |
| English (en) | Set your Notion token and parent page in settings first |
| 简体中文 (zh) | 请先在设置中配置 Notion Token 与父页面 |
| العربية (ar) | يرجى ضبط رمز Notion والصفحة الأم في الإعدادات أولاً |
| 日本語 (ja) | 先に設定で Notion トークンと親ページを設定してください |
| 한국어 (ko) | 먼저 설정에서 Notion 토큰과 상위 페이지를 지정하세요 |
| Español (es) | Configura primero tu token de Notion y la página principal en los ajustes |
| Français (fr) | Configurez d’abord votre jeton Notion et la page parente dans les paramètres |
| Deutsch (de) | Lege zuerst Notion-Token und Elternseite in den Einstellungen fest |
| Português (pt) | Defina primeiro seu token do Notion e a página principal nas configurações |
| Русский (ru) | Сначала задайте токен Notion и родительскую страницу в настройках |

### `gdocs.uploading` — Google Docs 上传中

| 语言 | 文案 |
| --- | --- |
| English (en) | Creating a Google Doc… |
| 简体中文 (zh) | 正在创建 Google 文档… |
| العربية (ar) | جارٍ إنشاء مستند Google… |
| 日本語 (ja) | Google ドキュメントを作成中… |
| 한국어 (ko) | Google 문서 만드는 중… |
| Español (es) | Creando un documento de Google… |
| Français (fr) | Création d’un Google Doc… |
| Deutsch (de) | Google-Dokument wird erstellt… |
| Português (pt) | Criando um documento Google… |
| Русский (ru) | Создание Google Документа… |

### `gdocs.uploaded` — Google Docs 成功（后接 → URL）

| 语言 | 文案 |
| --- | --- |
| English (en) | Google Doc created |
| 简体中文 (zh) | 已创建 Google 文档 |
| العربية (ar) | تم إنشاء مستند Google |
| 日本語 (ja) | Google ドキュメントを作成しました |
| 한국어 (ko) | Google 문서가 생성됨 |
| Español (es) | Documento de Google creado |
| Français (fr) | Google Doc créé |
| Deutsch (de) | Google-Dokument erstellt |
| Português (pt) | Documento Google criado |
| Русский (ru) | Google Документ создан |

### `obsidian.created` — Obsidian 笔记已创建

| 语言 | 文案 |
| --- | --- |
| English (en) | Note created in Obsidian |
| 简体中文 (zh) | 已在 Obsidian 中创建笔记 |
| العربية (ar) | تم إنشاء ملاحظة في Obsidian |
| 日本語 (ja) | Obsidian にノートを作成しました |
| 한국어 (ko) | Obsidian에 노트를 만들었습니다 |
| Español (es) | Nota creada en Obsidian |
| Français (fr) | Note créée dans Obsidian |
| Deutsch (de) | Notiz in Obsidian erstellt |
| Português (pt) | Nota criada no Obsidian |
| Русский (ru) | Заметка создана в Obsidian |

### `obsidian.createdFromClipboard` — Obsidian 经剪贴板创建（超长对话）

| 语言 | 文案 |
| --- | --- |
| English (en) | Note created in Obsidian (content passed via clipboard) |
| 简体中文 (zh) | 已在 Obsidian 中创建笔记（正文经剪贴板传入） |
| العربية (ar) | تم إنشاء ملاحظة في Obsidian (تم تمرير المحتوى عبر الحافظة) |
| 日本語 (ja) | Obsidian にノートを作成しました（本文はクリップボード経由） |
| 한국어 (ko) | Obsidian에 노트를 만들었습니다 (본문은 클립보드로 전달됨) |
| Español (es) | Nota creada en Obsidian (contenido enviado mediante el portapapeles) |
| Français (fr) | Note créée dans Obsidian (contenu transmis via le presse-papiers) |
| Deutsch (de) | Notiz in Obsidian erstellt (Inhalt über die Zwischenablage übergeben) |
| Português (pt) | Nota criada no Obsidian (conteúdo enviado pela área de transferência) |
| Русский (ru) | Заметка создана в Obsidian (содержимое передано через буфер обмена) |

### `obsidian.savedAsFile` — Obsidian 降级下载 .md（{file}）

| 语言 | 文案 |
| --- | --- |
| English (en) | Long conversation — saved as Markdown to add to your vault → {file} |
| 简体中文 (zh) | 对话较长，已导出为 Markdown 文件，请放入你的仓库 → {file} |
| العربية (ar) | محادثة طويلة — حُفظت كملف Markdown لإضافته إلى مخزنك ← {file} |
| 日本語 (ja) | 長い会話のため Markdown ファイルとして保存しました。Vault に追加してください → {file} |
| 한국어 (ko) | 대화가 길어 Markdown 파일로 저장했습니다. 보관함에 추가하세요 → {file} |
| Español (es) | Conversación larga: se guardó como Markdown para añadir a tu bóveda → {file} |
| Français (fr) | Conversation longue : enregistrée en Markdown à ajouter à votre coffre → {file} |
| Deutsch (de) | Lange Unterhaltung – als Markdown gespeichert, füge sie deinem Vault hinzu → {file} |
| Português (pt) | Conversa longa — salva como Markdown para adicionar ao seu cofre → {file} |
| Русский (ru) | Длинный диалог — сохранён как Markdown для добавления в хранилище → {file} |
