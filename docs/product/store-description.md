# Telemost Speakers — Store Descriptions

Extension Name: **Telemost Speakers** | Version: 0.1.0

---

## 1. Chrome Web Store — Russian

### Краткое описание (≤132 символов)

Записывает временную шкалу выступлений во время официальной записи Телемост — сохраняет JSON локально.

### Полное описание

Telemost Speakers — компаньон официальной записи Телемост. Расширение не записывает звук и не отправляет данные на серверы. Вместо этого оно отслеживает, кто говорил и когда, сохраняя полную временную шкалу встречи в виде JSON-файла.

**Что делает расширение:**
- Отслеживает активного говорящего во время официальной записи на компьютер
- Сохраняет временную шкалу в файл `telemost-speaker-timeline-*.json`
- Показывает статус записи и таймер в всплывающем окне
- Поддерживает одновременно несколько вкладок встреч
- Автоматически сохраняет черновик в localStorage каждые 3 секунды (защита от сбоев)
- Значок расширения становится красным во время записи

**Как использовать:**
1. Откройте встречу в Яндекс Телемост
2. Нажмите официальную кнопку "Записать на компьютер"
3. Расширение автоматически начнёт записывать временную шкалу говорящих
4. Когда встреча закончится, скачайте JSON-файл с полной информацией

**Приватность:**
- Никакого захвата звука
- Никаких данных на серверы
- 100% локальное хранение
- Полный контроль: вы скачиваете результат, когда захотите

**Ограничения:**
- Работает только с официальной записью Телемост (кнопка "Записать на компьютер")
- Только на телемост.yandex.ru

Используйте это расширение, если вам нужна структурированная временная шкала говорящих для последующей обработки встречи.

### Обоснование прав доступа

- `storage` — сохранение черновика встречи в localStorage для защиты от потери данных при сбое браузера
- `tabs` — отслеживание вкладок с Телемост для поддержки одновременных встреч и правильного определения активной записи
- `downloads` — автоматическая загрузка JSON-файла временной шкалы по завершении записи
- `host_permissions: telemost.yandex.ru` — доступ к странице встречи для анализа DOM и обнаружения активного говорящего

---

## 2. Chrome Web Store — English

### Short Description (≤132 characters)

Records speaker timeline during official Telemost recording — saves JSON locally with no audio or server uploads.

### Full Description

Telemost Speakers is a companion to official Telemost recording. The extension does not record audio and does not send data to any servers. Instead, it tracks who spoke and when, capturing the complete meeting timeline in a JSON file.

**What it does:**
- Tracks the active speaker during official "Record to computer" sessions
- Saves the timeline to a file named `telemost-speaker-timeline-*.json`
- Displays recording status and elapsed time in a popup window
- Supports multiple meeting tabs open simultaneously
- Automatically saves drafts to localStorage every 3 seconds (crash protection)
- Extension icon turns red during active recording

**How to use:**
1. Open a meeting in Яндекс Телемост
2. Click the official "Записать на компьютер" (Record to computer) button
3. The extension automatically begins capturing the speaker timeline
4. When the meeting ends, download the JSON file with complete speaker information

**Privacy:**
- No audio capture
- No server uploads
- 100% local storage
- Full control: download your data when you choose

**Limitations:**
- Only works with official Telemost recording (the "Record to computer" button)
- Only on telemost.yandex.ru

Use this extension if you need a structured speaker timeline for post-meeting analysis or transcript indexing.

### Permission Justification

- `storage` — caching draft meeting state in localStorage to protect against data loss on browser crash
- `tabs` — monitoring Telemost tabs to support simultaneous meetings and correctly identify the active recording session
- `downloads` — automatically saving the speaker timeline JSON file when recording completes
- `host_permissions: telemost.yandex.ru` — accessing the meeting page DOM to analyze and detect the active speaker

---

## 3. Firefox AMO — Russian

### Краткое резюме (≤250 символов)

Компаньон официальной записи Телемост. Отслеживает, кто говорил и когда, сохраняя временную шкалу в JSON. Без звука, без загрузок — 100% локально.

### Полное описание

Telemost Speakers помогает структурировать информацию о встречах в Яндекс Телемост. Расширение отслеживает активного говорящего во время официальной записи встречи и сохраняет эту информацию в виде JSON-файла.

**Возможности:**
- Отслеживание активного говорящего во время записи
- Сохранение полной временной шкалы встречи в JSON
- Статус записи и таймер в всплывающем окне
- Поддержка нескольких вкладок встреч одновременно
- Автосохранение черновика в localStorage (защита от сбоев)
- Визуальный индикатор записи (красный значок)

**Как использовать:**
1. Откройте встречу в Телемост
2. Нажмите "Записать на компьютер"
3. Расширение автоматически записывает временную шкалу
4. Скачайте JSON при завершении встречи

**Конфиденциальность:**
Расширение не записывает звук, не отправляет данные на серверы и хранит всё локально. Полный контроль над вашими данными.

**Ограничения:**
Работает только с официальной записью Телемост на сайте telemost.yandex.ru.

### Обоснование прав доступа

- `storage` — сохранение черновика в localStorage для защиты от потери данных
- `tabs` — отслеживание Телемост вкладок для поддержки одновременных встреч
- `downloads` — автоматическое сохранение JSON-файла
- `host_permissions: telemost.yandex.ru` — анализ DOM страницы для определения активного говорящего

---

## 4. Firefox AMO — English

### Short Summary (≤250 characters)

Companion to official Telemost recording. Tracks who spoke and when, saving the complete timeline as JSON. No audio, no uploads — 100% local storage.

### Full Description

Telemost Speakers helps structure meeting information in Яндекс Телемост. The extension tracks the active speaker during official meeting recording and saves this information as a JSON file for later analysis.

**Features:**
- Tracks the active speaker during recording sessions
- Saves the complete meeting timeline to JSON
- Displays recording status and elapsed timer in a popup
- Supports multiple meeting tabs simultaneously
- Automatic draft saving to localStorage (crash protection)
- Visual recording indicator (red extension icon)

**How to use:**
1. Open a meeting in Telemost
2. Click "Записать на компьютер" (Record to computer)
3. The extension automatically records the speaker timeline
4. Download the JSON file when the meeting ends

**Privacy:**
The extension does not record audio, does not send data to servers, and stores everything locally. You have complete control over your data.

**Limitations:**
Only works with official Telemost recording on telemost.yandex.ru.

### Permission Justification

- `storage` — saving draft state to localStorage for crash recovery
- `tabs` — monitoring Telemost tabs to support simultaneous meetings
- `downloads` — automatically saving the JSON timeline file
- `host_permissions: telemost.yandex.ru` — analyzing the meeting page DOM to detect the active speaker

---

## 5. Metadata

**Chrome Web Store:**
- Category: Productivity
- Tags: telemost, yandex, meeting, speaker, recording, timeline

**Firefox AMO:**
- Category: Productivity
- Tags: telemost, yandex, meeting, speaker, recording, timeline
