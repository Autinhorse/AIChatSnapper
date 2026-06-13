# 设置页文案参考（10 语）— Settings page reference

> 自动生成，请勿手改。数据源：`src/shared/i18n/messages.ts`。改了插件文案后运行 `node scripts/gen-settings-doc.mjs` 重新生成。
> 用途：做官网 howTo 时对照本文件，确保网页说明与插件界面一字不差。
> 界面源码：`src/options/App.vue`。区块顺序与页面从上到下一致。

插值变量含义：`{n}/{m}` 数量、`{file}` 文件名、`{name}` Notion 工作区名、`{title}` 标题、`{hosts}` 图片域名。

## ① 语言 Language

### `options.language` — 区块标题

| 语言 | 文案 |
| --- | --- |
| English (en) | Language |
| 简体中文 (zh) | 界面语言 |
| العربية (ar) | اللغة |
| 日本語 (ja) | 言語 |
| 한국어 (ko) | 언어 |
| Español (es) | Idioma |
| Français (fr) | Langue |
| Deutsch (de) | Sprache |
| Português (pt) | Idioma |
| Русский (ru) | Язык |

### `options.languageAuto` — 下拉选项（跟随系统）

| 语言 | 文案 |
| --- | --- |
| English (en) | Follow system |
| 简体中文 (zh) | 跟随系统 |
| العربية (ar) | حسب النظام |
| 日本語 (ja) | システムに従う |
| 한국어 (ko) | 시스템 따름 |
| Español (es) | Según el sistema |
| Français (fr) | Suivre le système |
| Deutsch (de) | System folgen |
| Português (pt) | Seguir o sistema |
| Русский (ru) | Как в системе |

- 📌 其余下拉项为各语言自称：English / 简体中文 / العربية / 日本語 / 한국어 / Español / Français / Deutsch / Português / Русский（不翻译）。

## ② 文件名模板 Filename template

### `options.filenameTemplate` — 区块标题

| 语言 | 文案 |
| --- | --- |
| English (en) | Filename template |
| 简体中文 (zh) | 文件名模板 |
| العربية (ar) | قالب اسم الملف |
| 日本語 (ja) | ファイル名テンプレート |
| 한국어 (ko) | 파일 이름 템플릿 |
| Español (es) | Plantilla de nombre de archivo |
| Français (fr) | Modèle de nom de fichier |
| Deutsch (de) | Dateinamenvorlage |
| Português (pt) | Modelo de nome de arquivo |
| Русский (ru) | Шаблон имени файла |

### `options.filenameTemplateHint` — 说明

| 语言 | 文案 |
| --- | --- |
| English (en) | Variables are replaced on export. |
| 简体中文 (zh) | 变量在导出时自动替换。 |
| العربية (ar) | تُستبدل المتغيرات عند التصدير. |
| 日本語 (ja) | 変数は書き出し時に置換されます。 |
| 한국어 (ko) | 변수는 내보낼 때 치환됩니다. |
| Español (es) | Las variables se reemplazan al exportar. |
| Français (fr) | Les variables sont remplacées à l’export. |
| Deutsch (de) | Variablen werden beim Export ersetzt. |
| Português (pt) | As variáveis são substituídas ao exportar. |
| Русский (ru) | Переменные подставляются при экспорте. |

### `options.previewLabel` — 预览标签

| 语言 | 文案 |
| --- | --- |
| English (en) | Preview |
| 简体中文 (zh) | 预览 |
| العربية (ar) | معاينة |
| 日本語 (ja) | プレビュー |
| 한국어 (ko) | 미리보기 |
| Español (es) | Vista previa |
| Français (fr) | Aperçu |
| Deutsch (de) | Vorschau |
| Português (pt) | Pré-visualização |
| Русский (ru) | Предпросмотр |

- 📌 可插入变量：{title} {platform} {date} {time} {model}（按钮插入到输入框，导出时替换）。占位输入 {title}。

## ③ 默认导出格式 Default export format

### `options.defaultFormat` — 区块标题

| 语言 | 文案 |
| --- | --- |
| English (en) | Default export format |
| 简体中文 (zh) | 默认导出格式 |
| العربية (ar) | صيغة التصدير الافتراضية |
| 日本語 (ja) | 既定の書き出し形式 |
| 한국어 (ko) | 기본 내보내기 형식 |
| Español (es) | Formato de exportación predeterminado |
| Français (fr) | Format d’export par défaut |
| Deutsch (de) | Standard-Exportformat |
| Português (pt) | Formato de exportação padrão |
| Русский (ru) | Формат экспорта по умолчанию |

- 📌 格式按钮文案为硬编码、不翻译：PDF / Word / PNG / Markdown / TXT / JSON（扩展名 pdf/docx/png/md/txt/json）。

## ④ 下载子文件夹 Download subfolder

### `options.subdir` — 区块标题

| 语言 | 文案 |
| --- | --- |
| English (en) | Download subfolder |
| 简体中文 (zh) | 下载子目录 |
| العربية (ar) | مجلد فرعي للتنزيل |
| 日本語 (ja) | ダウンロードのサブフォルダ |
| 한국어 (ko) | 다운로드 하위 폴더 |
| Español (es) | Subcarpeta de descargas |
| Français (fr) | Sous-dossier de téléchargement |
| Deutsch (de) | Download-Unterordner |
| Português (pt) | Subpasta de download |
| Русский (ru) | Подпапка загрузок |

### `options.subdirHint` — 说明

| 语言 | 文案 |
| --- | --- |
| English (en) | Relative to your browser download folder; leave blank for default. |
| 简体中文 (zh) | 相对浏览器下载目录，留空则用默认。 |
| العربية (ar) | بالنسبة إلى مجلد تنزيلات المتصفح؛ اتركه فارغًا للوضع الافتراضي. |
| 日本語 (ja) | ブラウザのダウンロードフォルダからの相対。空欄で既定。 |
| 한국어 (ko) | 브라우저 다운로드 폴더 기준 상대 경로. 비우면 기본값. |
| Español (es) | Relativa a tu carpeta de descargas; déjala vacía para el valor predeterminado. |
| Français (fr) | Relatif à votre dossier de téléchargements ; laissez vide pour la valeur par défaut. |
| Deutsch (de) | Relativ zum Download-Ordner des Browsers; leer lassen für Standard. |
| Português (pt) | Relativa à pasta de downloads do navegador; deixe vazio para o padrão. |
| Русский (ru) | Относительно папки загрузок браузера; пусто — по умолчанию. |

- 📌 默认值 / 占位：AIChatSnapper（相对浏览器下载目录，留空则用默认）。

## ⑤ PDF 自定义 PDF customization

### `options.pdfCustom` — 区块标题

| 语言 | 文案 |
| --- | --- |
| English (en) | PDF customization |
| 简体中文 (zh) | PDF 自定义 |
| العربية (ar) | تخصيص PDF |
| 日本語 (ja) | PDF カスタマイズ |
| 한국어 (ko) | PDF 사용자 지정 |
| Español (es) | Personalización de PDF |
| Français (fr) | Personnalisation PDF |
| Deutsch (de) | PDF-Anpassung |
| Português (pt) | Personalização de PDF |
| Русский (ru) | Настройка PDF |

### `options.pageSize` — 行标签

| 语言 | 文案 |
| --- | --- |
| English (en) | Page size |
| 简体中文 (zh) | 页面大小 |
| العربية (ar) | حجم الصفحة |
| 日本語 (ja) | ページサイズ |
| 한국어 (ko) | 페이지 크기 |
| Español (es) | Tamaño de página |
| Français (fr) | Taille de page |
| Deutsch (de) | Seitengröße |
| Português (pt) | Tamanho da página |
| Русский (ru) | Размер страницы |

- 📌 页大小按钮：A4 / Letter（硬编码不翻译）。

### `options.margin` — 行标签

| 语言 | 文案 |
| --- | --- |
| English (en) | Margins |
| 简体中文 (zh) | 页边距 |
| العربية (ar) | الهوامش |
| 日本語 (ja) | 余白 |
| 한국어 (ko) | 여백 |
| Español (es) | Márgenes |
| Français (fr) | Marges |
| Deutsch (de) | Ränder |
| Português (pt) | Margens |
| Русский (ru) | Поля |

### `options.marginNarrow` — 页边距选项

| 语言 | 文案 |
| --- | --- |
| English (en) | Narrow |
| 简体中文 (zh) | 窄 |
| العربية (ar) | ضيق |
| 日本語 (ja) | 狭い |
| 한국어 (ko) | 좁게 |
| Español (es) | Estrecho |
| Français (fr) | Étroites |
| Deutsch (de) | Schmal |
| Português (pt) | Estreita |
| Русский (ru) | Узкие |

### `options.marginNormal` — 页边距选项

| 语言 | 文案 |
| --- | --- |
| English (en) | Normal |
| 简体中文 (zh) | 标准 |
| العربية (ar) | عادي |
| 日本語 (ja) | 標準 |
| 한국어 (ko) | 보통 |
| Español (es) | Normal |
| Français (fr) | Normales |
| Deutsch (de) | Normal |
| Português (pt) | Normal |
| Русский (ru) | Обычные |

### `options.marginWide` — 页边距选项

| 语言 | 文案 |
| --- | --- |
| English (en) | Wide |
| 简体中文 (zh) | 宽 |
| العربية (ar) | واسع |
| 日本語 (ja) | 広い |
| 한국어 (ko) | 넓게 |
| Español (es) | Ancho |
| Français (fr) | Larges |
| Deutsch (de) | Breit |
| Português (pt) | Larga |
| Русский (ru) | Широкие |

### `options.theme` — 行标签

| 语言 | 文案 |
| --- | --- |
| English (en) | Theme |
| 简体中文 (zh) | 主题 |
| العربية (ar) | السمة |
| 日本語 (ja) | テーマ |
| 한국어 (ko) | 테마 |
| Español (es) | Tema |
| Français (fr) | Thème |
| Deutsch (de) | Design |
| Português (pt) | Tema |
| Русский (ru) | Тема |

### `options.themeLight` — 主题选项

| 语言 | 文案 |
| --- | --- |
| English (en) | Light |
| 简体中文 (zh) | 浅色 |
| العربية (ar) | فاتح |
| 日本語 (ja) | ライト |
| 한국어 (ko) | 라이트 |
| Español (es) | Claro |
| Français (fr) | Clair |
| Deutsch (de) | Hell |
| Português (pt) | Claro |
| Русский (ru) | Светлая |

### `options.themeDark` — 主题选项

| 语言 | 文案 |
| --- | --- |
| English (en) | Dark |
| 简体中文 (zh) | 深色 |
| العربية (ar) | داكن |
| 日本語 (ja) | ダーク |
| 한국어 (ko) | 다크 |
| Español (es) | Oscuro |
| Français (fr) | Sombre |
| Deutsch (de) | Dunkel |
| Português (pt) | Escuro |
| Русский (ru) | Тёмная |

### `options.fontSize` — 行标签（后接「 {n}pt」，滑块 8–16pt，默认 10）

| 语言 | 文案 |
| --- | --- |
| English (en) | Body font size |
| 简体中文 (zh) | 正文字号 |
| العربية (ar) | حجم خط النص |
| 日本語 (ja) | 本文の文字サイズ |
| 한국어 (ko) | 본문 글자 크기 |
| Español (es) | Tamaño de letra del cuerpo |
| Français (fr) | Taille du texte |
| Deutsch (de) | Schriftgröße des Texts |
| Português (pt) | Tamanho da fonte do corpo |
| Русский (ru) | Размер основного шрифта |

### `options.toc` — 复选框（默认关）

| 语言 | 文案 |
| --- | --- |
| English (en) | Generate table of contents (lists questions, clickable) |
| 简体中文 (zh) | 生成目录（列出各提问，可点击跳转） |
| العربية (ar) | إنشاء جدول محتويات (يسرد الأسئلة، قابل للنقر) |
| 日本語 (ja) | 目次を生成（質問を一覧、クリックで移動） |
| 한국어 (ko) | 목차 생성(질문 목록, 클릭 이동) |
| Español (es) | Generar índice (lista las preguntas, con enlaces) |
| Français (fr) | Générer une table des matières (liste les questions, cliquable) |
| Deutsch (de) | Inhaltsverzeichnis erstellen (listet Fragen, anklickbar) |
| Português (pt) | Gerar sumário (lista as perguntas, clicável) |
| Русский (ru) | Создать оглавление (список вопросов, со ссылками) |

### `options.headerMeta` — 复选框（默认开）

| 语言 | 文案 |
| --- | --- |
| English (en) | Show source and export time |
| 简体中文 (zh) | 显示来源与导出时间 |
| العربية (ar) | إظهار المصدر ووقت التصدير |
| 日本語 (ja) | 出典と書き出し時刻を表示 |
| 한국어 (ko) | 출처와 내보낸 시각 표시 |
| Español (es) | Mostrar origen y hora de exportación |
| Français (fr) | Afficher la source et l’heure d’export |
| Deutsch (de) | Quelle und Exportzeit anzeigen |
| Português (pt) | Mostrar origem e hora de exportação |
| Русский (ru) | Показывать источник и время экспорта |

## ⑥ 导出思考过程 Thinking / reasoning

### `options.includeThinking` — 复选框标题（默认关）

| 语言 | 文案 |
| --- | --- |
| English (en) | Export thinking / reasoning steps |
| 简体中文 (zh) | 导出思考过程 / 推理步骤 |
| العربية (ar) | تصدير خطوات التفكير / الاستدلال |
| 日本語 (ja) | 思考 / 推論ステップを書き出す |
| 한국어 (ko) | 사고 / 추론 단계 내보내기 |
| Español (es) | Exportar pasos de pensamiento / razonamiento |
| Français (fr) | Exporter le raisonnement / les étapes de réflexion |
| Deutsch (de) | Denk-/Argumentationsschritte exportieren |
| Português (pt) | Exportar etapas de pensamento / raciocínio |
| Русский (ru) | Экспортировать ход размышлений / рассуждений |

### `options.includeThinkingHint` — 说明

| 语言 | 文案 |
| --- | --- |
| English (en) | Include reasoning models’ thinking and Deep Research. Off by default; only the final answer is exported. |
| 简体中文 (zh) | 包含推理模型的思考过程与 Deep Research。默认关闭，仅导出最终回答。 |
| العربية (ar) | تضمين تفكير نماذج الاستدلال والبحث المتعمّق. مُعطَّل افتراضيًا؛ يُصدَّر الجواب النهائي فقط. |
| 日本語 (ja) | 推論モデルの思考や Deep Research を含めます。既定はオフで、最終回答のみ書き出します。 |
| 한국어 (ko) | 추론 모델의 사고와 Deep Research를 포함합니다. 기본은 꺼짐이며 최종 답변만 내보냅니다. |
| Español (es) | Incluye el razonamiento de los modelos y Deep Research. Desactivado por defecto; solo se exporta la respuesta final. |
| Français (fr) | Inclure la réflexion des modèles de raisonnement et la Deep Research. Désactivé par défaut ; seule la réponse finale est exportée. |
| Deutsch (de) | Schließt das Denken von Reasoning-Modellen und Deep Research ein. Standardmäßig aus; nur die finale Antwort wird exportiert. |
| Português (pt) | Inclui o raciocínio dos modelos e a Deep Research. Desativado por padrão; apenas a resposta final é exportada. |
| Русский (ru) | Включает рассуждения моделей и Deep Research. По умолчанию выключено; экспортируется только итоговый ответ. |

## ⑦ Notion 集成 Notion integration

### `notion.title` — 区块标题

| 语言 | 文案 |
| --- | --- |
| English (en) | Notion integration |
| 简体中文 (zh) | Notion 集成 |
| العربية (ar) | تكامل Notion |
| 日本語 (ja) | Notion 連携 |
| 한국어 (ko) | Notion 연동 |
| Español (es) | Integración con Notion |
| Français (fr) | Intégration Notion |
| Deutsch (de) | Notion-Integration |
| Português (pt) | Integração com o Notion |
| Русский (ru) | Интеграция с Notion |

### `notion.tokenHint` — 说明

| 语言 | 文案 |
| --- | --- |
| English (en) | Create a Connection at notion.so/my-integrations, copy its secret, then add the connection to your target page. |
| 简体中文 (zh) | 在 notion.so/my-integrations 创建 Connection，复制其密钥，再到目标页面把该连接加上。 |
| العربية (ar) | أنشئ Connection على notion.so/my-integrations، وانسخ سرّه، ثم أضف الاتصال إلى صفحتك المستهدفة. |
| 日本語 (ja) | notion.so/my-integrations で Connection を作成し、シークレットをコピーして、対象ページにその接続を追加してください。 |
| 한국어 (ko) | notion.so/my-integrations에서 Connection을 만들고 시크릿을 복사한 뒤, 대상 페이지에 해당 연결을 추가하세요. |
| Español (es) | Crea una Connection en notion.so/my-integrations, copia su secreto y añade la conexión a tu página de destino. |
| Français (fr) | Créez une Connection sur notion.so/my-integrations, copiez son secret, puis ajoutez la connexion à votre page cible. |
| Deutsch (de) | Erstelle eine Connection auf notion.so/my-integrations, kopiere ihr Secret und füge die Verbindung deiner Zielseite hinzu. |
| Português (pt) | Crie uma Connection em notion.so/my-integrations, copie o segredo e adicione a conexão à sua página de destino. |
| Русский (ru) | Создайте Connection на notion.so/my-integrations, скопируйте секрет и добавьте подключение к целевой странице. |

### `notion.tokenLabel` — 输入标签（密码框，占位 ntn_…）

| 语言 | 文案 |
| --- | --- |
| English (en) | Integration token |
| 简体中文 (zh) | 集成 Token |
| العربية (ar) | رمز التكامل |
| 日本語 (ja) | 連携トークン |
| 한국어 (ko) | 연동 토큰 |
| Español (es) | Token de integración |
| Français (fr) | Jeton d’intégration |
| Deutsch (de) | Integrations-Token |
| Português (pt) | Token de integração |
| Русский (ru) | Токен интеграции |

### `notion.test` — 按钮

| 语言 | 文案 |
| --- | --- |
| English (en) | Test connection |
| 简体中文 (zh) | 测试连接 |
| العربية (ar) | اختبار الاتصال |
| 日本語 (ja) | 接続をテスト |
| 한국어 (ko) | 연결 테스트 |
| Español (es) | Probar conexión |
| Français (fr) | Tester la connexion |
| Deutsch (de) | Verbindung testen |
| Português (pt) | Testar conexão |
| Русский (ru) | Проверить подключение |

### `notion.loadPages` — 按钮

| 语言 | 文案 |
| --- | --- |
| English (en) | Load pages |
| 简体中文 (zh) | 加载可选页面 |
| العربية (ar) | تحميل الصفحات |
| 日本語 (ja) | ページを読み込む |
| 한국어 (ko) | 페이지 불러오기 |
| Español (es) | Cargar páginas |
| Français (fr) | Charger les pages |
| Deutsch (de) | Seiten laden |
| Português (pt) | Carregar páginas |
| Русский (ru) | Загрузить страницы |

### `notion.parentLabel` — 标签（目标父页面）

| 语言 | 文案 |
| --- | --- |
| English (en) | Target parent page |
| 简体中文 (zh) | 目标父页面 |
| العربية (ar) | الصفحة الأم المستهدفة |
| 日本語 (ja) | 出力先の親ページ |
| 한국어 (ko) | 대상 상위 페이지 |
| Español (es) | Página principal de destino |
| Français (fr) | Page parente cible |
| Deutsch (de) | Ziel-Elternseite |
| Português (pt) | Página principal de destino |
| Русский (ru) | Целевая родительская страница |

### `notion.parentManual` — 输入占位（或粘贴页面 URL/ID）

| 语言 | 文案 |
| --- | --- |
| English (en) | Or paste a page URL / ID |
| 简体中文 (zh) | 或粘贴页面 URL / ID |
| العربية (ar) | أو الصق رابط / معرّف صفحة |
| 日本語 (ja) | またはページの URL / ID を貼り付け |
| 한국어 (ko) | 또는 페이지 URL / ID 붙여넣기 |
| Español (es) | O pega la URL / ID de una página |
| Français (fr) | Ou collez l’URL / ID d’une page |
| Deutsch (de) | Oder Seiten-URL / ID einfügen |
| Português (pt) | Ou cole a URL / ID de uma página |
| Русский (ru) | Или вставьте URL / ID страницы |

### `notion.parentSet` — 已选父页面提示（{title}）

| 语言 | 文案 |
| --- | --- |
| English (en) | Parent: {title} |
| 简体中文 (zh) | 父页面：{title} |
| العربية (ar) | الأصل: {title} |
| 日本語 (ja) | 親ページ：{title} |
| 한국어 (ko) | 상위: {title} |
| Español (es) | Principal: {title} |
| Français (fr) | Parent : {title} |
| Deutsch (de) | Eltern: {title} |
| Português (pt) | Principal: {title} |
| Русский (ru) | Родитель: {title} |

### `notion.connected` — 连接成功提示（{name}）

| 语言 | 文案 |
| --- | --- |
| English (en) | Connected: {name} |
| 简体中文 (zh) | 已连接：{name} |
| العربية (ar) | متصل: {name} |
| 日本語 (ja) | 接続済み：{name} |
| 한국어 (ko) | 연결됨: {name} |
| Español (es) | Conectado: {name} |
| Français (fr) | Connecté : {name} |
| Deutsch (de) | Verbunden: {name} |
| Português (pt) | Conectado: {name} |
| Русский (ru) | Подключено: {name} |

## ⑧ Obsidian

### `obsidian.vaultLabel` — 区块标题（输入标签，占位 My Vault）

| 语言 | 文案 |
| --- | --- |
| English (en) | Obsidian vault name (optional) |
| 简体中文 (zh) | Obsidian 仓库名（可选） |
| العربية (ar) | اسم مخزن Obsidian (اختياري) |
| 日本語 (ja) | Obsidian Vault 名（任意） |
| 한국어 (ko) | Obsidian 보관함 이름(선택) |
| Español (es) | Nombre de la bóveda de Obsidian (opcional) |
| Français (fr) | Nom du coffre Obsidian (facultatif) |
| Deutsch (de) | Name des Obsidian-Vaults (optional) |
| Português (pt) | Nome do cofre do Obsidian (opcional) |
| Русский (ru) | Имя хранилища Obsidian (необязательно) |

### `obsidian.vaultHint` — 说明

| 语言 | 文案 |
| --- | --- |
| English (en) | Notes are created locally via the obsidian:// link — no upload, no login. Leave blank to use your last-opened vault. |
| 简体中文 (zh) | 通过 obsidian:// 链接在本地创建笔记——不上传、不登录。留空则用最后打开的仓库。 |
| العربية (ar) | تُنشأ الملاحظات محليًا عبر رابط ‎obsidian://‎ — دون رفع ودون تسجيل دخول. اتركه فارغًا لاستخدام آخر مخزن مفتوح. |
| 日本語 (ja) | obsidian:// リンクでローカルにノートを作成します（アップロード・ログイン不要）。空欄なら最後に開いた Vault を使用します。 |
| 한국어 (ko) | obsidian:// 링크로 로컬에 노트를 만듭니다(업로드·로그인 없음). 비우면 마지막으로 연 보관함을 사용합니다. |
| Español (es) | Las notas se crean localmente mediante el enlace obsidian://, sin subida ni inicio de sesión. Déjalo vacío para usar la última bóveda abierta. |
| Français (fr) | Les notes sont créées localement via le lien obsidian://, sans envoi ni connexion. Laissez vide pour utiliser le dernier coffre ouvert. |
| Deutsch (de) | Notizen werden lokal über den obsidian://-Link erstellt – kein Upload, kein Login. Leer lassen, um den zuletzt geöffneten Vault zu verwenden. |
| Português (pt) | As notas são criadas localmente pelo link obsidian://, sem envio nem login. Deixe em branco para usar o último cofre aberto. |
| Русский (ru) | Заметки создаются локально через ссылку obsidian:// — без загрузки и входа. Оставьте пустым, чтобы использовать последнее открытое хранилище. |

## ⑨ 反馈与帮助 Feedback & help

### `feedback.title` — 区块标题

| 语言 | 文案 |
| --- | --- |
| English (en) | Feedback & help |
| 简体中文 (zh) | 反馈与帮助 |
| العربية (ar) | الملاحظات والمساعدة |
| 日本語 (ja) | フィードバックとヘルプ |
| 한국어 (ko) | 피드백 및 도움말 |
| Español (es) | Comentarios y ayuda |
| Français (fr) | Retours et aide |
| Deutsch (de) | Feedback & Hilfe |
| Português (pt) | Feedback e ajuda |
| Русский (ru) | Обратная связь и помощь |

### `feedback.hint` — 说明

| 语言 | 文案 |
| --- | --- |
| English (en) | Opens our feedback page in a new tab. We don’t upload your conversations. For problem reports, an anonymized diagnostic (no chat content) is copied to your clipboard — review it and paste it into the form if you wish. |
| 简体中文 (zh) | 在新标签页打开我们的反馈页。我们不会上传你的对话。报告问题时，会把一段已匿名的诊断信息（无对话正文）复制到剪贴板——请你检查后，如愿意再粘贴到表单。 |
| العربية (ar) | يفتح صفحة الملاحظات في تبويب جديد. لا نرفع محادثاتك. عند الإبلاغ عن مشكلة، تُنسخ معلومات تشخيص مجهولة (دون محتوى المحادثة) إلى الحافظة — راجعها والصقها في النموذج إن رغبت. |
| 日本語 (ja) | フィードバックページを新しいタブで開きます。会話はアップロードしません。問題報告時は、匿名化された診断情報（会話本文なし）がクリップボードにコピーされます。内容を確認し、よろしければフォームに貼り付けてください。 |
| 한국어 (ko) | 피드백 페이지를 새 탭에서 엽니다. 대화는 업로드하지 않습니다. 문제 신고 시 익명화된 진단 정보(대화 내용 없음)가 클립보드에 복사됩니다. 확인 후 원하시면 양식에 붙여넣으세요. |
| Español (es) | Abre nuestra página de comentarios en una pestaña nueva. No subimos tus conversaciones. Al informar de un problema, se copia un diagnóstico anonimizado (sin contenido del chat) al portapapeles: revísalo y pégalo en el formulario si quieres. |
| Français (fr) | Ouvre notre page de retours dans un nouvel onglet. Nous n’envoyons pas vos conversations. Pour un signalement, un diagnostic anonymisé (sans contenu de discussion) est copié dans le presse‑papiers : relisez‑le et collez‑le dans le formulaire si vous le souhaitez. |
| Deutsch (de) | Öffnet unsere Feedback-Seite in einem neuen Tab. Wir laden deine Unterhaltungen nicht hoch. Beim Melden eines Problems wird eine anonymisierte Diagnose (ohne Chatinhalt) in die Zwischenablage kopiert – prüfe sie und füge sie bei Bedarf ins Formular ein. |
| Português (pt) | Abre nossa página de feedback em uma nova aba. Não enviamos suas conversas. Ao relatar um problema, um diagnóstico anonimizado (sem conteúdo da conversa) é copiado para a área de transferência — revise e cole no formulário se quiser. |
| Русский (ru) | Открывает страницу обратной связи в новой вкладке. Мы не загружаем ваши диалоги. При сообщении о проблеме анонимная диагностика (без содержимого чата) копируется в буфер обмена — проверьте её и при желании вставьте в форму. |

### `feedback.suggest` — 按钮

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

### `feedback.reportBug` — 按钮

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

## ⑩ 顶栏 / 通用 Top bar & misc

### `options.title` — 页面标题（显示为「AI Chat Snapper · {title}」）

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

### `options.saved` — 保存成功提示

| 语言 | 文案 |
| --- | --- |
| English (en) | Saved |
| 简体中文 (zh) | 已保存 |
| العربية (ar) | تم الحفظ |
| 日本語 (ja) | 保存しました |
| 한국어 (ko) | 저장됨 |
| Español (es) | Guardado |
| Français (fr) | Enregistré |
| Deutsch (de) | Gespeichert |
| Português (pt) | Salvo |
| Русский (ru) | Сохранено |

### `options.resetDefaults` — 底部「恢复默认」链接

| 语言 | 文案 |
| --- | --- |
| English (en) | Reset to defaults |
| 简体中文 (zh) | 恢复默认设置 |
| العربية (ar) | استعادة الإعدادات الافتراضية |
| 日本語 (ja) | 既定値に戻す |
| 한국어 (ko) | 기본값으로 재설정 |
| Español (es) | Restablecer valores predeterminados |
| Français (fr) | Réinitialiser les valeurs par défaut |
| Deutsch (de) | Auf Standard zurücksetzen |
| Português (pt) | Restaurar padrões |
| Русский (ru) | Сбросить к стандартным |
