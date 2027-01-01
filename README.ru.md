<div align="center">

<img src="src-tauri/icons/forces.svg" alt="Логотип Forces" width="84" height="84" />

# Forces

**Спокойный настольный клиент для Linux в эстетике Rosé Pine для практики на Codeforces.**

<sub><a href="README.md">English</a> · <b>Русский</b></sub>

<p>
  <a href="https://github.com/Yue3448/Forces/releases/latest"><img alt="Последний релиз" src="https://img.shields.io/github/v/release/Yue3448/Forces?style=for-the-badge&color=c4a7e7&labelColor=1e1c24" /></a>
  <a href="https://github.com/Yue3448/Forces/actions/workflows/linux-packages.yml"><img alt="Сборка Linux-пакетов" src="https://img.shields.io/github/actions/workflow/status/Yue3448/Forces/linux-packages.yml?style=for-the-badge&label=linux%20build&color=9ccfd8&labelColor=1e1c24" /></a>
  <a href="https://github.com/Yue3448/Forces/commits/main"><img alt="Последний коммит" src="https://img.shields.io/github/last-commit/Yue3448/Forces?style=for-the-badge&color=f6c177&labelColor=1e1c24" /></a>
  <a href="https://github.com/Yue3448/Forces/stargazers"><img alt="Звёзды на GitHub" src="https://img.shields.io/github/stars/Yue3448/Forces?style=for-the-badge&color=ebbcba&labelColor=1e1c24" /></a>
</p>

<p>
  <img alt="Платформа: Linux" src="https://img.shields.io/badge/Platform-Linux-31748f?style=flat-square&logo=linux&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Arch Linux x86_64" src="https://img.shields.io/badge/Arch_Linux-x86__64-1793d1?style=flat-square&logo=archlinux&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Debian 13 amd64" src="https://img.shields.io/badge/Debian_13-amd64-a81d33?style=flat-square&logo=debian&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2.x-24c8db?style=flat-square&logo=tauri&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Rust Edition 2024" src="https://img.shields.io/badge/Rust-2024-dea584?style=flat-square&logo=rust&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square&logo=typescript&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Vite 7" src="https://img.shields.io/badge/Vite-7-c4a7e7?style=flat-square&logo=vite&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=e0def4&labelColor=1e1c24" />
</p>

<p>
  <img alt="CodeMirror 6" src="https://img.shields.io/badge/CodeMirror-6-d30707?style=flat-square&logo=codemirror&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="SQLite Bundled" src="https://img.shields.io/badge/SQLite-bundled-9ccfe4?style=flat-square&logo=sqlite&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="KaTeX Math" src="https://img.shields.io/badge/Math-KaTeX-9ccfd8?style=flat-square&logo=latex&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="Vitest 4" src="https://img.shields.io/badge/Tests-Vitest_4-f6c177?style=flat-square&logo=vitest&logoColor=e0def4&labelColor=1e1c24" />
  <img alt="i18n: EN / RU" src="https://img.shields.io/badge/i18n-EN_%7C_RU-c4a7e7?style=flat-square&labelColor=1e1c24" />
  <img alt="Неофициальный клиент" src="https://img.shields.io/badge/Status-Unofficial_%C2%B7_Non--commercial-ebbcba?style=flat-square&labelColor=1e1c24" />
  <img alt="Разработано с OpenAI Codex" src="https://img.shields.io/badge/Built_with-OpenAI_Codex-31748f?style=flat-square&labelColor=1e1c24" />
  <img alt="Официальный судья: Codeforces" src="https://img.shields.io/badge/Judge-Codeforces-f6c177?style=flat-square&labelColor=1e1c24" />
  <img alt="Без входа в аккаунт" src="https://img.shields.io/badge/Auth-No_Sign--in_Required-9ccfd8?style=flat-square&labelColor=1e1c24" />
</p>

<p>
  <a href="#скачать-forces">Скачать</a> ·
  <a href="#возможности">Возможности</a> ·
  <a href="#горячие-клавиши">Клавиши</a> ·
  <a href="#использование">Использование</a> ·
  <a href="#локальная-сборка">Сборка</a> ·
  <a href="#документация">Документация</a>
</p>

</div>

---

> **О проекте.** Forces — неофициальный личный некоммерческий клиент для Linux для работы с **публичными** профилями, задачами и историей посылок Codeforces. **Единственным официальным судьёй остаётся Codeforces.** Forces не запрашивает пароли, не создаёт сессии сайта и не отправляет решения автоматически. Приложение полностью разработано с помощью **OpenAI Codex** под руководством человека (**Yue3448** — идея, развитие продукта и тестирование; **OpenAI Codex** — реализация). Ни Codeforces, ни OpenAI не аффилированы с Forces и не одобряют этот проект.

---

## Возможности

| Раздел | Что умеет Forces |
| --- | --- |
| **Публичный трекинг** | Отслеживание любого текущего ника на Codeforces без входа в аккаунт. При запуске сначала открывается локальный кэш, затем проверяются последние 20 публичных посылок; ручное обновление сканирует всю историю (включая перепроверки). |
| **Каталог и аналитика** | Кэшированный каталог задач с поиском, фильтрами по рейтингу и темам, навигацией с клавиатуры, тепловой картой активности, графиками решений по неделям, вердиктов и сложности. |
| **Редактор CodeMirror 6** | Подсветка и цветные скобки в палитре Rosé Pine, подсветка парных скобок, направляющие отступов, сворачивание кода, поиск и замена (`Ctrl+F` / `Ctrl+H`), надёжные `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` (EN и RU), отступы `Tab` / `Shift+Tab` и выход из редактора по `Escape`, затем `Tab`. |
| **Инструменты редактора** | Выделите слово для подсветки совпадений. Под редактором доступны переход к строке, ручная вставка сниппетов для Python и Kotlin и синтаксические подсказки для Python. Нажмите на строку стека вызовов Python с именем `main.py`, чтобы перейти к ней в неизменённом черновике. |
| **Ненавязчивое автодополнение** | Лёгкие подсказки только идентификаторов (ключевые слова, встроенные функции и локальные символы) после 2 символов (задержка 300 мс) или по `Ctrl+Space`. Принятие — только по `Tab` или клику; `Enter`, `Space` и пунктуация не принимают подсказку. Без автоматической вставки сниппетов, ghost-текста и ИИ. Автозакрытие пар — только для `()`, `[]`, `{}`, `''`, `""`. |
| **Сворачиваемый сайдбар** | Плавное (180 мс) переключение между развёрнутым (212 px, иконки и подписи) и свёрнутым (56 px, центрированные иконки и всплывающие подсказки) режимами через кнопку или `Ctrl+B`. Состояние сохраняется между запусками без потери черновика, курсора и истории undo. |
| **Локальные условия** | Вставка из буфера обмена (HTML приоритетнее обычного текста) с редактируемым Markdown, локальным рендером формул [KaTeX](https://katex.org/), проверкой неоднозначных формул, диагностикой буфера, импортом UTF-8 HTML и приёмом из [Competitive Companion](https://github.com/jmerle/competitive-companion) на порту `27127`. |
| **Локальные тесты в песочнице** | Опциональный запуск собственного кода на Python 3 и Kotlin с ограничениями через systemd user services, cgroup v2 и bubblewrap. Локальное совпадение не является официальным вердиктом. |
| **Персонализация** | Тёмная и светлая темы, акценты Iris / Ocean / Mint, интерфейс на русском и английском языках, независимое масштабирование интерфейса, условий и редактора, Блокнот (закладки, повторение, заметки) и опциональная интеграция WakaTime. |

---

## Скачать Forces

Для [последнего стабильного релиза](https://github.com/Yue3448/Forces/releases/latest) выберите пакет для своего дистрибутива и выполните команду в папке загрузки. Оба пакета содержат ярлык для меню приложений и работают без Node и dev-сервера.

| Система | Файл | Установка |
| --- | --- | --- |
| **Arch Linux x86_64** (OpenSSL 4) | [forces-x86_64.pkg.tar.zst](https://github.com/Yue3448/Forces/releases/latest/download/forces-x86_64.pkg.tar.zst) | `sudo pacman -U ./forces-x86_64.pkg.tar.zst` |
| **Debian 13 amd64** | [forces-amd64.deb](https://github.com/Yue3448/Forces/releases/latest/download/forces-amd64.deb) | `sudo apt install ./forces-amd64.deb` |

Чтобы проверить целостность, сохраните [SHA256SUMS-linux](https://github.com/Yue3448/Forces/releases/latest/download/SHA256SUMS-linux) рядом с пакетом и выполните:

```sh
sha256sum --ignore-missing -c SHA256SUMS-linux
```

Напротив скачанного пакета должно появиться `OK`. Закройте Forces перед обновлением. Если ранее использовался [локальный установщик](#установка-в-меню-приложений-linux), сначала удалите ту копию. Покрытие тестами описано в [описании релиза](https://github.com/Yue3448/Forces/releases/latest).

---

## Горячие клавиши

| Сочетание | Действие |
| --- | --- |
| `Ctrl+K` | Открыть палитру команд |
| `Ctrl+B` | Свернуть / развернуть левую боковую панель |
| `Alt+1` – `Alt+7` | Переход между разделами (Главная, Задачи, Рабочая область, Посылки, Аналитика, Блокнот, Настройки) |
| `Ctrl+Shift+F` | Режим фокуса в рабочей области |
| `Alt+R` / `Alt+Shift+R` | Запустить выбранный тест или весь набор в рабочей области |
| `Ctrl+G` | Перейти к строке в редакторе |
| `Ctrl+S` | Явное сохранение текущего черновика |
| `/` | Перейти к поиску по каталогу (вне текстовых полей) |
| `Tab` / `Shift+Tab` | Принять выбранную подсказку или добавить / уменьшить отступ (в редакторе) |
| `Escape`, затем `Tab` | Увести фокус из редактора (штатная доступность CodeMirror) |
| `Ctrl+Space` | Открыть меню подсказок вручную |
| `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` | Отмена / повтор (на латинице и кириллице) |
| `Ctrl+F` / `Ctrl+H` | Поиск / замена в редакторе |
| `Ctrl+Shift+V` | Вставить условие из буфера обмена (вкладка «Условие», вне текстовых полей) |
| `Ctrl+Shift+D` | Дублировать строку в редакторе |
| `Ctrl+/` · `Ctrl+]` / `Ctrl+[` | Комментарий · Отступ / уменьшение отступа |
| `Alt+↑` / `Alt+↓` · `Ctrl+Alt+↑` / `↓` | Перенос строки · Мультикурсор |

Глобальные сочетания работают и на латинской, и на кириллической раскладке (через fallback по `event.code`) и настраиваются в разделе **Настройки → Сочетания клавиш**.

---

## Использование

Введите текущий ник Codeforces на **Главной**. Приложение загрузит публичный профиль и все публично видимые посылки, а затем каталог задач (если его ещё нет). Кнопка **Сменить ник** переключает активный профиль после проверки. **Обновить профиль** и **Обновить каталог** работают независимо.

Нажмите на статус синхронизации в нижней панели, чтобы открыть **Настройки → Интеграции**. **Обновить всё** обновляет профиль, всю публичную историю и каталог. В случае ошибки отображаются затронутый метод и наличие сохранённого кэша. Подробности: [проверки подключения и ограничения](docs/CONNECTIVITY.md).

Forces сначала показывает локальный кэш. При запуске проверяются 20 последних публичных посылок активного профиля (при необходимости — следующие страницы до стыковки). Гостевой режим работает офлайн. Проверку при запуске можно отключить в **Настройки → Общие → Обновлять посылки при запуске**.

Разделы **Главная** и **Аналитика** считают статистику по всей сохранённой истории; **Посылки** показывают по 50 строк на страницу. Подробности определений метрик — в [DESIGN.md](DESIGN.md).

В **Рабочей области** вкладка **Условие** открывает официальную ссылку в браузере и позволяет сохранить локальную копию для офлайн-практики. Черновики и заметки остаются на устройстве. Разделитель панелей двигается мышью и стрелками. Официальный текст и отправка решений всегда выполняются на Codeforces.

### Чтение локального условия и запуск примеров

Используйте только завершённые публичные задачи и материалы, которые вы имеете право сохранять. Forces не делает запросов на сайт Codeforces.

1. В **Рабочая область → Условие** нажмите **Открыть в Codeforces**. Выделите и скопируйте условие в браузере вручную.
2. Вернитесь во вкладку и нажмите **Вставить из буфера обмена** или `Ctrl+Shift+V` (вне текстового поля). HTML имеет приоритет перед обычным текстом (лимит — 1 МиБ).
3. Проверьте предпросмотр и язык. При необходимости исправьте текст или формулы через **Редактировать Markdown** и нажмите **Сохранить**.
4. Для распознанных примеров откройте **Проверить примеры** и нажмите **Перенести в локальный тест**. **Свой тест** возвращает к вашим входным данным.

Функция **Проверить оформление формул** позволяет сравнить неоднозначное выражение с предложенным LaTeX и принять или отклонить правку. **Исходный материал** хранит копию для восстановления. **Диагностика буфера обмена** помогает сравнить форматы Firefox и Chromium перед импортом. Подробнее: [docs/research/PROBLEM_RETRIEVAL.md](docs/research/PROBLEM_RETRIEVAL.md).

В разделе **Файлы и Competitive Companion** также доступны:

- **Импортировать HTML или JSON** — одна сохранённая страница UTF-8 HTML или файл задания Companion до 1 МиБ (используйте только публичные страницы без входа в аккаунт).
- **Получить примеры** — однократный локальный POST на порт **27127** в течение 60 секунд из [Competitive Companion](https://github.com/jmerle/competitive-companion).
- Просмотрщик поддерживает подмножество HTML, локальный [KaTeX](https://katex.org/) и встроенные PNG; он не подгружает внешние изображения и не выполняет скрипты.

**Блокнот** хранит закладки, очередь повторения, отметки о самостоятельном/с помощью решении и локальные черновики.

---

## Настройки и локальные тесты

Откройте **Настройки** сочетанием `Alt+7`. Доступны выбор стартового раздела, синхронизации, темы, акцента, масштабирования, параметров редактора, путей к инструментам и сочетаний клавиш. Очистка каталога сохраняет профили, историю и черновики.

В разделе **Рабочая область → Локальные тесты** можно проверить свой код на Python 3, PyPy 3 или Kotlin, если нужная среда установлена. Для остальных языков доступно ручное сравнение вывода. Примеры из условия открываются только для чтения. Создайте копию или добавьте свой тест и дайте ему название. Личные тесты сохраняются вместе с черновиком. Включите «Проверять ответ» при пустом поле, если ожидаете пустой вывод.

`Alt+R` запускает выбранный тест, `Alt+Shift+R` запускает до 20 тестов. Кнопка «Остановить» прерывает текущий этап и пропускает оставшиеся тесты. «Повторить ошибки» проверяет исправленный код на тестах, где предыдущий запуск завершился ошибкой или расхождением. Результаты остаются в памяти до выхода из этой рабочей области. Если поменяли только ожидаемый ответ или режим сравнения, нажмите «Сравнить заново», чтобы использовать уже полученный вывод.

В режиме «Точно» важен каждый символ. «По строкам» приравнивает CRLF к LF и не учитывает один завершающий перевод строки. «По словам» сравнивает последовательность слов, разделённых пробельными символами. Первое расхождение подсвечивается. Время включает запуск песочницы. Официальный вердикт даёт только Codeforces.

Для запуска локального теста требуются `/usr/bin/python3` (3.10+), пользовательские службы `systemd`, `cgroup v2` (CPU, память, задачи) и `bubblewrap` с user namespaces. Для Kotlin дополнительно нужны компилятор Kotlin и совместимая Java. Неподдерживаемые конфигурации безопасно отключают запуск. Подробности: [docs/PHASE5.md](docs/PHASE5.md).

---

## WakaTime

По умолчанию трекинг выключен. Настраивается в **Настройки → Интеграции**. Можно использовать существующий CLI или установить закреплённую сборку для Linux x86_64. Личный ключ сохраняется через системный диалог (Zenity + `secret-tool` + Secret Service). Содержимое черновиков остаётся на устройстве; отправляются только метаданные активности. См. [описание приватности и очередей](docs/PHASE5.md).

---

## Установка в меню приложений Linux

Установите [зависимости сборки](#локальная-сборка), Python 3, `desktop-file-utils` и тему иконок `hicolor`. Из корня репозитория выполните от обычного пользователя:

```sh
npm ci
npm run tauri -- build --no-bundle
python3 packaging/linux/install.py
```

Запуск идёт через `~/.local/bin/forces` без Node и dev-сервера. Ярлык и иконки ставятся в `$XDG_DATA_HOME` (по умолчанию `~/.local/share`).

Для обновления повторите сборку и установку. Для удаления закройте Forces и выполните:

```sh
python3 packaging/linux/install.py --uninstall
```

Профили, черновики и настройки сохраняются. Подробнее: [docs/LINUX_DESKTOP.md](docs/LINUX_DESKTOP.md).

---

## Локальная сборка

Требуются стабильный Rust (Cargo, rustfmt, Clippy), Node 22.12+ и npm. Разработка проверялась на Rust 1.99.1, Node 22.23.3 и npm 12.2.1.

- **Arch Linux:** `base-devel`, `pkgconf`, `webkit2gtk-4.1`, `gtk3`, `openssl`, `librsvg`, `xdotool`
- **Debian 13 / Ubuntu 24.04+ / 26.04:** `build-essential`, `pkg-config`, `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libssl-dev`, `librsvg2-dev`, `libxdo-dev` *(проверка на Ubuntu ещё впереди)*

```sh
npm ci
cargo fetch --locked --manifest-path src-tauri/Cargo.toml
npm run tauri -- dev
```

Автономная релизная сборка (встраивает фронтенд и SQLite, запускается без Node и Vite):

```sh
npm run tauri -- build --no-bundle
./src-tauri/target/release/forces
```

---

## Проверки

```sh
python3 -B -m unittest discover -s src-tauri
# Опциональные синтетические тесты песочницы
FORCES_TEST_RUNNER=1 python3 -B -m unittest discover -s src-tauri
npm run lint
npm test
npm run build
npx prettier --check src *.ts *.js *.json index.html
cd src-tauri
cargo fmt --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked
```

Форматирование: `npm run format` в корне и `cargo fmt` в `src-tauri`. Отдельный opt-in тест публичного API: `FORCES_TEST_HANDLE=<handle> cargo test --locked public_reads -- --ignored --nocapture` внутри `src-tauri`.

---

## Локальные данные

| Данные | Расположение |
| --- | --- |
| Активный ник, публичные посылки, тайминги, импортированные условия | `$XDG_DATA_HOME/app.forces.desktop/forces.sqlite3` (обычно `~/.local/share`) |
| Черновики, заметки, тесты, отметки, настройки | Локальное хранилище WebKit для origin приложения *(без шифрования, с квотой)* |

Храните резервные копии важных решений отдельно и не вводите секреты. Чтобы сбросить кэш SQLite, закройте Forces и перенесите каталог данных в сторону (не делайте этого во время cooldown).

---

## Документация

| Документ | Назначение |
| --- | --- |
| [PROGRESS.md](PROGRESS.md) | Проверенный прогресс, тесты и известные ограничения |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Предварительная архитектура приложения |
| [DESIGN.md](DESIGN.md) | Визуальная система, масштабирование и определения метрик |
| [ROADMAP.md](docs/ROADMAP.md) | Дорожная карта и условия этапов 1/3 |
| [DECISIONS.md](docs/DECISIONS.md) | Решения и карточки задач |
| [docs/PHASE5.md](docs/PHASE5.md) | Настройки, WakaTime, лимиты песочницы и события |
| [docs/LINUX_DESKTOP.md](docs/LINUX_DESKTOP.md) | Упаковка для Linux, релизная автоматизация и приватный Arch runtime |
| [docs/CONNECTIVITY.md](docs/CONNECTIVITY.md) | Надёжность синхронизации и ограничения |
| [docs/research/FEASIBILITY.md](docs/research/FEASIBILITY.md) | Оценка реализуемости этапа 0 |
| [docs/research/PROBLEM_RETRIEVAL.md](docs/research/PROBLEM_RETRIEVAL.md) | Импорт условий, восстановление формул и диагностика буфера |
| [docs/research/POC_RESULTS.md](docs/research/POC_RESULTS.md) | Результаты прототипов этапа 1 |

---

## Авторы и лицензия

- **Идея, направление продукта и тестирование:** Yue3448
- **Реализация:** OpenAI Codex
- **Лицензия проекта:** лицензия проекта не объявлена
- **Сторонние компоненты:** адаптированная кнопка [shadcn/ui button](https://ui.shadcn.com/r/styles/new-york-v4/button.json) распространяется под [лицензией MIT](src/components/ui/LICENSE.md).
