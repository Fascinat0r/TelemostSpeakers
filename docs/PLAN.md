# План реализации проекта Telemost Speaker Timeline

## 0. Выбранный стек

Фиксируем один стек, без альтернатив:

```text
Framework: WXT
Language: TypeScript
UI popup: React
Unit tests: Vitest
E2E/browser tests: Playwright
Agent research: Playwright MCP
Package manager: pnpm
Build orchestration: Makefile
CI: GitHub Actions
Browser targets: Chrome MV3 + Firefox MV3
```

Почему именно так: WXT поддерживает сборку расширений под Chrome, Firefox, Edge, Safari и Chromium-браузеры из одной кодовой базы, а также умеет работать с Manifest V2/V3. Для нашего проекта это даёт одну продуктовую кодовую базу и отдельные билды под Chrome Web Store и Firefox Add-ons. ([WXT][1])

Playwright MCP берём для исследовательской фазы: это MCP-сервер от Microsoft, который даёт агенту возможность управлять браузером через Playwright, открывать страницы, взаимодействовать с UI, получать snapshots и исследовать поведение веб-приложения. ([GitHub][2])

---

# 1. Цель реализации

Сделать расширение, которое:

```text
1. Работает только на telemost.yandex.ru.
2. Не записывает аудио самостоятельно.
3. Активируется только во время официальной записи Телемоста.
4. Локально фиксирует, кто был активным спикером и в какие интервалы.
5. После завершения официальной записи сохраняет speaker_timeline.json.
6. Поддерживает несколько вкладок Телемоста параллельно.
7. Не отправляет данные на внешние серверы.
```

Ключевой продуктовый принцип:

```text
Нет официальной записи — нет разметки спикеров.
```

---

# 2. Этап 1 — исследование Телемоста через Playwright MCP + agent

## 2.1. Цель исследования

Понять, как Телемост отображает:

```text
- состояние официальной записи;
- активного говорящего;
- список участников;
- смену активного спикера;
- окончание записи;
- поведение при нескольких участниках;
- поведение при нескольких вкладках;
- поведение при перезагрузке страницы;
- поведение при reconnect.
```

Результатом этапа должен стать не код расширения, а **аналитический документ**, на основании которого можно писать стабильную первую версию.

## 2.2. Подготовка исследовательского стенда

Нужно создать тестовую среду:

```text
1. Основной аккаунт — организатор встречи.
2. Второй аккаунт — участник.
3. Третий аккаунт — участник для сценариев с 3+ людьми.
4. Отдельные браузерные профили.
5. Отдельная папка для артефактов исследования.
6. Шаблон логирования наблюдений.
```

Все тесты проводить только на тестовых встречах, без реальных пользовательских разговоров.

## 2.3. Задачи для Playwright MCP agent

Агент должен проходить сценарии как пользователь и собирать наблюдения.

Сценарий A — базовая встреча:

```text
1. Открыть Телемост.
2. Создать встречу.
3. Подключить второго участника.
4. Проверить состояние до записи.
5. Включить официальную запись.
6. Зафиксировать, что изменилось в интерфейсе.
7. Остановить запись.
8. Зафиксировать, что изменилось после остановки.
```

Сценарий B — активный спикер:

```text
1. Участник A говорит.
2. Участник B молчит.
3. Зафиксировать визуальные признаки активного спикера.
4. Участник B говорит.
5. Зафиксировать смену активного спикера.
6. Проверить, как быстро меняется подсветка.
7. Проверить, что происходит при короткой реплике.
8. Проверить, что происходит при одновременной речи.
```

Сценарий C — официальный recording-gate:

```text
1. До официальной записи активные спикеры не должны фиксироваться.
2. После старта официальной записи фиксация должна начинаться.
3. После остановки записи фиксация должна завершаться.
4. Если запись не стартовала — файл не должен создаваться.
```

Сценарий D — участники:

```text
1. Участник с камерой.
2. Участник без камеры.
3. Участник с одинаковым именем.
4. Участник переименовался.
5. Участник вышел и зашёл снова.
6. Участник свернут в списке или не виден в основной сетке.
```

Сценарий E — несколько вкладок:

```text
1. Открыть две разные встречи в двух вкладках.
2. Включить запись только в первой.
3. Убедиться, что timeline пишется только для первой.
4. Включить запись во второй.
5. Убедиться, что каждая вкладка ведёт отдельную сессию.
6. Остановить запись в одной вкладке.
7. Убедиться, что вторая продолжает работать.
```

Сценарий F — аварийные ситуации:

```text
1. Обновление страницы во время записи.
2. Закрытие вкладки во время записи.
3. Потеря сети.
4. Reconnect.
5. Перезапуск браузера.
6. Зависание/долгое отсутствие DOM-изменений.
```

## 2.4. Что агент должен собрать

На каждый сценарий:

```text
- screenshots;
- DOM snapshots;
- текстовое описание изменений интерфейса;
- признаки официальной записи;
- признаки активного спикера;
- стабильные и нестабильные UI-маркеры;
- edge cases;
- гипотезы по селекторам;
- риски поломки;
- рекомендации для первой версии.
```

Важно: на этапе исследования мы не строим скрытый перехват внутренних API. Первая версия должна опираться на видимое состояние интерфейса: официальный статус записи и визуальный активный спикер.

---

# 3. Этап 2 — аналитический документ по Телемосту

После исследования собирается отдельный документ:

```text
docs/research/telemost-behavior-analysis.md
```

Структура документа:

```text
1. Executive summary
2. Цель исследования
3. Методика исследования
4. Тестовая среда
5. Сценарии исследования
6. Как Телемост показывает официальную запись
7. Как Телемост показывает активного спикера
8. Поведение при смене спикера
9. Поведение при нескольких участниках
10. Поведение при нескольких вкладках
11. Поведение при сбоях
12. Candidate selectors
13. Надёжные признаки
14. Ненадёжные признаки
15. Ограничения первой версии
16. Риски поддержки
17. Product recommendations
18. Go / No-Go решение для MVP
```

Критерий готовности документа:

```text
Разработчик может открыть документ и понять, какие состояния нужно отслеживать,
какие сценарии поддерживать в MVP, какие кейсы считаются известными ограничениями.
```

---

# 4. Этап 3 — проектирование продукта MVP

## 4.1. MVP scope

В первую версию входит:

```text
- запуск только на telemost.yandex.ru;
- определение начала официальной записи;
- определение окончания официальной записи;
- фиксация активного спикера;
- сохранение speaker_timeline.json;
- popup со статусом;
- настройка enabled / disabled;
- поддержка нескольких вкладок;
- восстановление черновика timeline при сбое вкладки;
- базовая диагностика.
```

В первую версию не входит:

```text
- собственная запись аудио;
- отправка данных на backend;
- автоматическая расшифровка;
- редактирование timeline;
- облачная синхронизация;
- перехват WebRTC;
- перехват WebSocket;
- модификация интерфейса Телемоста.
```

## 4.2. Основной пользовательский сценарий

```text
1. Пользователь устанавливает расширение.
2. Открывает встречу в Телемосте.
3. Запускается официальная запись Телемоста.
4. Расширение замечает официальный recording-state.
5. Расширение начинает локальный speaker timeline.
6. Во время встречи фиксируются интервалы активных спикеров.
7. Официальная запись завершается.
8. Расширение сохраняет speaker_timeline.json.
9. Пользователь получает companion-файл к официальной записи.
```

---

# 5. Структура проекта

```text
telemost-speaker-timeline/
  README.md
  Makefile
  package.json
  pnpm-lock.yaml
  tsconfig.json
  wxt.config.ts
  vitest.config.ts
  playwright.config.ts

  entrypoints/
    background.ts
    content.ts
    popup/
      index.html
      main.tsx
      App.tsx

  src/
    app/
      constants.ts
      permissions.ts
      version.ts

    telemost/
      detectOfficialRecording.ts
      detectActiveSpeaker.ts
      participantRegistry.ts
      tabSession.ts
      selectors.ts
      domSnapshot.ts

    timeline/
      TimelineRecorder.ts
      TimelineEvent.ts
      TimelineSession.ts
      timelineSchema.ts
      exportTimelineJson.ts
      validateTimeline.ts

    storage/
      localStorageRepository.ts
      sessionDraftRepository.ts
      tabStateRepository.ts

    browser/
      runtimeMessages.ts
      downloadFile.ts
      tabIdentity.ts
      browserApi.ts

    resilience/
      heartbeat.ts
      recoveryManager.ts
      crashDraft.ts
      errorReporterLocal.ts

    popup/
      useExtensionStatus.ts
      useTabSessions.ts
      StatusBadge.tsx
      SettingsPanel.tsx

    diagnostics/
      debugLog.ts
      diagnosticSnapshot.ts

  tests/
    unit/
      timelineRecorder.test.ts
      timelineSchema.test.ts
      participantRegistry.test.ts
      recordingStateMachine.test.ts

    dom/
      detectOfficialRecording.test.ts
      detectActiveSpeaker.test.ts

    fixtures/
      telemost/
        recording-off.html
        recording-on.html
        active-speaker-one.html
        active-speaker-switch.html
        participant-renamed.html
        participant-left.html

    e2e/
      extension-load.spec.ts
      popup-status.spec.ts
      timeline-export.spec.ts
      multi-tab.spec.ts
      recovery.spec.ts

  docs/
    vision-scope.md
    implementation-plan.md
    research/
      telemost-behavior-analysis.md
      scenario-checklist.md
      findings/
        001-recording-state.md
        002-active-speaker.md
        003-multi-tab.md

    product/
      privacy-positioning.md
      store-description.md

    qa/
      manual-test-plan.md
      release-checklist.md

  scripts/
    prepare-release.ts
    validate-manifest.ts
    collect-build-info.ts

  dist/
    .gitkeep
```

---

# 6. Архитектура работы расширения

## 6.1. Content script

Главный рабочий модуль.

Отвечает за:

```text
- наблюдение за страницей Телемоста;
- определение официальной записи;
- определение активного спикера;
- ведение timeline;
- локальный draft;
- завершение и экспорт файла.
```

## 6.2. Background

Координационный слой.

Отвечает за:

```text
- состояние вкладок;
- сообщения между popup и content script;
- хранение настроек;
- служебные операции;
- диагностику.
```

В Chrome MV3 background работает как service worker, поэтому нельзя полагаться на то, что он будет жить постоянно. Playwright и Chrome docs отдельно описывают особенности тестирования и работы расширений в MV3; при тестах расширение загружается в persistent context, а extension id можно получать динамически. ([Playwright][3])

## 6.3. Popup

Минимальный интерфейс.

Показывает:

```text
- включено ли расширение;
- обнаружена ли встреча Телемоста;
- идёт ли официальная запись;
- пишется ли speaker timeline;
- сколько событий уже собрано;
- была ли ошибка;
- где будет сохранён файл.
```

Popup не должен быть обязательным для работы. Если popup закрыт, запись timeline продолжается в content script.

---

# 7. Поддержка нескольких вкладок

## 7.1. Принцип

Каждая вкладка Телемоста — отдельная session.

```text
tabId + frameId + meetingFingerprint = TimelineSession
```

Для каждой сессии хранится:

```text
- sessionId;
- tabId;
- meetingTitle или meetingFingerprint;
- recordingState;
- startedAt;
- lastHeartbeatAt;
- currentSpeaker;
- eventsCount;
- draftLocation;
```

## 7.2. Правила поведения

```text
1. Если запись идёт в одной вкладке, это не влияет на другие вкладки.
2. Если открыты две встречи, создаются две независимые сессии.
3. Если одна вкладка закрылась, её draft сохраняется отдельно.
4. Если пользователь открыл тот же meeting в новой вкладке, это новая сессия, пока не доказано обратное.
5. Если official recording включён в двух вкладках, экспортируются два отдельных JSON-файла.
```

## 7.3. Имена файлов

```text
telemost-speaker-timeline-2026-05-27T14-30-00-tab-123.json
telemost-speaker-timeline-2026-05-27T14-30-00-tab-456.json
```

Если удаётся безопасно определить название встречи, оно добавляется в имя файла.

## 7.4. Popup при нескольких вкладках

Popup должен показывать список активных сессий:

```text
- Вкладка 1: запись идёт, 42 события
- Вкладка 2: запись не идёт
- Вкладка 3: ошибка восстановления
```

---

# 8. Отказоустойчивость

## 8.1. Основные риски

```text
- пользователь закрыл вкладку во время записи;
- страница перезагрузилась;
- браузер выгрузил background service worker;
- Телемост перерисовал DOM;
- официальный recording-state временно исчез;
- активный спикер перестал определяться;
- несколько событий пришли почти одновременно;
- файл не скачался;
- пользователь ушёл со страницы до остановки записи.
```

## 8.2. Recovery strategy

Раз в несколько секунд content script сохраняет draft:

```text
session metadata
current speaker
open interval
closed events
last known recording state
last heartbeat
```

Если страница закрылась или обновилась, draft остаётся локально.

При следующей загрузке Телемоста расширение проверяет:

```text
- есть ли незавершённый draft;
- был ли он создан недавно;
- можно ли его восстановить;
- нужно ли предложить пользователю скачать partial timeline.
```

## 8.3. Graceful degradation

Если активный спикер не определяется, но официальная запись идёт:

```text
1. Timeline не ломается.
2. Текущий открытый интервал закрывается.
3. В диагностике фиксируется speaker_detection_lost.
4. При восстановлении определения создаются новые интервалы.
```

Если официальный recording-state временно пропал:

```text
1. Не останавливать timeline мгновенно.
2. Использовать короткое окно устойчивости.
3. Останавливать только если состояние записи отсутствует достаточно долго.
```

Это нужно, чтобы интерфейсные мигания не создавали ложные остановки.

## 8.4. Partial export

Если нормальное завершение невозможно, расширение должно уметь сохранить:

```text
partial-speaker-timeline.json
```

Внутри файла явно указывается:

```text
status: "partial"
reason: "tab_closed" | "page_unloaded" | "recording_state_lost" | "manual_export"
```

---

# 9. Тесты

## 9.1. Unit tests

Покрывают чистую бизнес-логику.

Обязательные тесты:

```text
TimelineRecorder:
- старт записи;
- смена спикера;
- закрытие интервала;
- остановка записи;
- отсутствие событий до official recording;
- короткие интервалы;
- неизвестный спикер;
- overlapping-сценарии на уровне state machine.

ParticipantRegistry:
- участник появился;
- участник переименовался;
- участник вышел;
- одинаковые имена;
- неизвестный participant id.

Timeline schema:
- валидный JSON;
- partial JSON;
- пустой timeline;
- corrupted draft.
```

## 9.2. DOM tests

Покрывают извлечение состояния из HTML fixtures.

Обязательные тесты:

```text
detectOfficialRecording:
- recording off;
- recording on;
- recording timer visible;
- recording notification visible;
- misleading text на странице.

detectActiveSpeaker:
- один активный спикер;
- смена активного спикера;
- нет активного спикера;
- активный спикер без камеры;
- участник в списке, но не в основной сетке;
- одинаковые display names.
```

## 9.3. E2E tests через Playwright

Playwright официально поддерживает тестирование Chrome extensions через запуск браузера с загруженным расширением; в тестах можно получать extension id и проверять popup/страницы расширения. ([Playwright][3])

Обязательные E2E:

```text
1. Расширение загружается.
2. Popup открывается.
3. На не-Telemost странице расширение не активно.
4. На Telemost fixture странице расширение видит встречу.
5. До official recording timeline не создаётся.
6. После official recording создаётся session.
7. При смене speaker создаются события.
8. При остановке записи экспортируется JSON.
9. Две вкладки ведут две независимые сессии.
10. Закрытие вкладки создаёт partial draft.
11. Перезагрузка страницы восстанавливает draft.
12. Disabled mode полностью отключает сбор timeline.
```

## 9.4. Manual QA

Перед каждым релизом:

```text
Chrome Stable
Firefox Stable

Сценарии:
- один участник;
- два участника;
- три участника;
- запись начал я;
- запись начал другой участник;
- запись остановлена;
- запись запрещена;
- участник переименовался;
- участник вышел и вернулся;
- две вкладки;
- перезагрузка страницы;
- закрытие вкладки;
- плохая сеть;
- длинная встреча 60+ минут.
```

---

# 10. Make-сборки

Makefile должен быть единым входом для разработки и релиза.

```text
make install
make dev-chrome
make dev-firefox
make test
make test-unit
make test-dom
make test-e2e
make lint
make typecheck
make build
make build-chrome
make build-firefox
make zip
make zip-chrome
make zip-firefox
make release-check
make clean
```

## 10.1. Development commands

```text
make install
```

Устанавливает зависимости.

```text
make dev-chrome
```

Запускает dev-режим Chrome.

```text
make dev-firefox
```

Запускает dev-режим Firefox.

## 10.2. Quality commands

```text
make typecheck
make lint
make test
make test-e2e
```

Перед merge в main должны проходить все проверки.

## 10.3. Build commands

```text
make build-chrome
make build-firefox
```

Создают production-билды.

```text
make zip-chrome
make zip-firefox
```

Создают store-ready архивы.

## 10.4. Release command

```text
make release-check
```

Должен проверять:

```text
- version синхронизирована;
- changelog обновлён;
- permissions не расширились случайно;
- privacy text актуален;
- Chrome build создан;
- Firefox build создан;
- web-ext lint прошёл;
- E2E прошли;
- manual QA checklist заполнен.
```

---

# 11. CI/CD

## 11.1. Pull Request pipeline

На каждый PR:

```text
1. pnpm install
2. typecheck
3. lint
4. unit tests
5. DOM tests
6. build Chrome
7. build Firefox
8. E2E smoke tests
9. artifact upload
```

## 11.2. Main branch pipeline

После merge в main:

```text
1. Полная сборка.
2. Полные E2E.
3. Генерация dev artifacts.
4. Сохранение build artifacts.
```

## 11.3. Release pipeline

На git tag:

```text
1. Проверка версии.
2. Production build Chrome.
3. Production build Firefox.
4. Создание zip artifacts.
5. Store validation.
6. Draft release в GitHub.
7. Ручное подтверждение публикации.
```

Первую публикацию лучше оставить ручной. Автоматическую публикацию подключать после 2–3 стабильных релизов.

---

# 12. Публикация

## 12.1. Chrome Web Store

Шаги:

```text
1. Создать developer account.
2. Подготовить production zip.
3. Заполнить описание.
4. Заполнить privacy practices.
5. Добавить screenshots.
6. Указать permissions justification.
7. Загрузить zip.
8. Отправить на review.
```

Chrome официально описывает публикацию как процесс после регистрации developer account, подготовки расширения и загрузки пакета в Chrome Web Store. ([Chrome for Developers][4])

Для Chrome позиционирование должно быть максимально простым:

```text
Расширение сохраняет локальный timeline активных спикеров
только во время официальной записи Яндекс Телемоста.
Данные не отправляются на сервер.
```

## 12.2. Firefox Add-ons

Шаги:

```text
1. Создать аккаунт разработчика AMO.
2. Собрать Firefox zip.
3. Прогнать web-ext lint.
4. Подготовить описание.
5. Подготовить privacy policy.
6. Загрузить add-on.
7. Дождаться review/signing.
```

Mozilla описывает процесс публикации через Add-on Developer Hub / AMO, а `web-ext` используется как CLI-инструмент для разработки, проверки, сборки и подписания Firefox extensions. ([Firefox Extension Workshop][5])

## 12.3. Privacy policy

Обязательно указать:

```text
- расширение работает только на telemost.yandex.ru;
- расширение не записывает аудио;
- расширение не отправляет данные на сервер;
- расширение сохраняет локальный JSON;
- JSON может содержать имена участников и таймкоды активности;
- пользователь сам контролирует файл после сохранения.
```

---

# 13. Release checklist

Перед первой публикацией:

```text
Product:
- V&S утверждён.
- Implementation Plan утверждён.
- Privacy positioning утверждён.
- Store description утверждён.

Research:
- Telemost behavior analysis готов.
- Recording-state признаки подтверждены.
- Active-speaker признаки подтверждены.
- Multi-tab поведение подтверждено.

Engineering:
- Chrome build работает.
- Firefox build работает.
- Timeline export работает.
- Multi-tab работает.
- Partial recovery работает.
- Disabled mode работает.

Testing:
- Unit tests passed.
- DOM tests passed.
- E2E tests passed.
- Manual QA completed.

Compliance:
- Нет audio recording.
- Нет backend upload.
- Нет broad host permissions.
- Нет remote code.
- Permissions минимальны.
- Privacy policy готова.
```

---

# 14. Поэтапный roadmap

## Phase 1 — Research

Результат:

```text
docs/research/telemost-behavior-analysis.md
```

Критерий готовности:

```text
Понятно, как определять official recording и active speaker.
Есть список стабильных и нестабильных признаков.
Есть решение Go / No-Go для MVP.
```

## Phase 2 — Project skeleton

Результат:

```text
WXT-проект
TypeScript
React popup
Vitest
Playwright
Makefile
CI skeleton
```

Критерий готовности:

```text
make dev-chrome
make dev-firefox
make test
make build
```

работают.

## Phase 3 — Timeline core

Результат:

```text
TimelineRecorder
TimelineSession
ParticipantRegistry
JSON schema
Unit tests
```

Критерий готовности:

```text
State machine полностью покрыта тестами.
```

## Phase 4 — Telemost integration

Результат:

```text
detectOfficialRecording
detectActiveSpeaker
session lifecycle
local draft
export JSON
```

Критерий готовности:

```text
На fixture-страницах весь сценарий проходит автоматически.
```

## Phase 5 — Multi-tab + resilience

Результат:

```text
tab sessions
parallel recording
draft recovery
partial export
heartbeat
```

Критерий готовности:

```text
Две вкладки работают независимо.
Закрытие вкладки не теряет полностью данные.
```

## Phase 6 — E2E + manual QA

Результат:

```text
Playwright E2E
Manual QA checklist
release artifacts
```

Критерий готовности:

```text
Chrome и Firefox проходят smoke + regression.
```

## Phase 7 — Store preparation

Результат:

```text
Chrome zip
Firefox zip
Privacy policy
Store descriptions
Screenshots
Release notes
```

Критерий готовности:

```text
Расширение готово к первой ручной публикации.
```

---

# 15. Итоговая стратегия

Сначала не писать расширение вслепую. Первый deliverable — **аналитический документ о поведении Телемоста**, собранный через Playwright MCP + agent.

Затем — минимальное расширение на **WXT + TypeScript + React**, которое не пишет аудио, не отправляет данные наружу и работает только как companion к официальной записи.
