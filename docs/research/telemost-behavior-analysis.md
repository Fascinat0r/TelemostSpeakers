# Telemost Behavior Analysis

**Status:** In progress  
**Date started:** 2026-05-27  
**Research method:** Playwright MCP browser automation + MutationObserver  
**Meeting used:** `https://telemost.yandex.ru/j/18772634945549`  
**Account:** Fascinator9240@yandex.ru (Никита Кулаков)

---

## 1. Executive Summary

Первичное исследование подтвердило, что расширение можно построить на стабильных DOM-маркерах.

**Ключевые находки:**

1. **Recording state** — определяется через `data-testid="local-recording-stop-button"`. Этот элемент появляется в тулбаре только когда запись активна. Стабильность: HIGH.

2. **Active speaker** — определяется через CSS-класс `rootStroke_*` на элементе `DIV.root_ypmDo`. Класс добавляется/убирается в реальном времени при старте/остановке речи. Подтверждено MutationObserver. Стабильность: MEDIUM (хеш в имени класса меняется при деплое).

3. **Internal engine** — Телемост использует WebRTC-движок под названием **Goloom** (`GoloomParticipantsRenderer`, `goloom_mid_audio`).

**Go / No-Go decision:** **GO ✅** — все ключевые сигналы подтверждены с 2–3 участниками.

---

## 2. Research goal

Понять, как Телемост отображает:
- Official recording state ✅ Confirmed
- Active speaker ✅ Confirmed (2 + 3 participants)
- Participant list ✅ Confirmed — `[class*="TextName"]` inside `root_y*` tiles
- Speaker change ✅ Confirmed — near-instantaneous `rootStroke_*` toggle
- Recording end ✅ Confirmed — `.webm` file download immediately on stop
- Multi-participant behavior ✅ Confirmed — 3 participants, deduplication works
- Multi-tab behavior ✅ Confirmed — fully independent per tab
- Page reload / reconnect behavior ✅ Confirmed — `beforeunload` dialog, recording state lost

---

## 3. Research methodology

- Playwright MCP browser automation для навигации и DOM-инспекции
- JavaScript `evaluate()` для чтения computed styles и атрибутов
- `MutationObserver` для отслеживания live изменений классов
- Screenshots для каждого ключевого состояния

---

## 4. Test environment

- Primary account (organizer): Fascinator9240@yandex.ru (Никита Кулаков)
- Secondary account (participant): не использовался в этой сессии
- Browser: Playwright MCP (Chromium)
- Research date: 2026-05-27

---

## 5. Scenarios completed

- [x] Публичная страница telemost.yandex.ru
- [x] Редирект на авторизацию
- [x] Структура интерфейса встречи
- [x] Все `data-testid` атрибуты
- [x] Recording state (start/stop)
- [x] Active speaker — self-view (MutationObserver)
- [x] Active speaker — 2nd participant (Диана Курзакова)
- [x] Active speaker — 3rd participant (maria kozunova)
- [x] Смена активного спикера (speaker switch confirmed)
- [x] Recording stop → file download (`.webm`)
- [x] Multi-tab — 2 simultaneous meetings, independent state
- [x] Edge case: page reload during recording (beforeunload → lobby, state lost)
- [ ] Close tab during recording
- [ ] Network loss / reconnect

---

## 6. How Telemost shows official recording

### Recording state detection

**Primary selector:** `document.querySelector('[data-testid="local-recording-stop-button"]')`

- Returns element → recording is **active**
- Returns `null` → recording is **not active**

### Observed markers

| Marker | Type | Selector | Stability |
|--------|------|----------|-----------|
| Stop button in toolbar | DOM element | `[data-testid="local-recording-stop-button"]` | HIGH |
| Stop button aria-label | Attribute | `button[aria-label="Остановить запись на компьютер"]` | HIGH |
| Stop button title | Attribute | `button[title="Остановить запись на компьютер"]` | HIGH |
| Start option in popup | DOM element | `[data-testid="local-recording-start-button"]` | HIGH |
| Red pulsing SVG circle | Visual | SVG with `animate` inside stop button | MEDIUM |

### Recording start sequence

1. Toolbar: кнопка "Ещё" (`data-testid="more-popup-alt-button"`)
2. Popup: появляется `[data-testid="local-recording-start-button"]`
3. Click → popup закрывается
4. Toolbar: появляется `[data-testid="local-recording-stop-button"]` со значком "Запись / Компьютер"

### Recording stop sequence

1. Click `[data-testid="local-recording-stop-button"]`
2. Кнопка исчезает из toolbar
3. Browser инициирует скачивание файла

### Important note

"Записать на компьютер" — это **локальная запись на компьютер пользователя** (не облачная запись). Файл сохраняется на устройство организатора. Именно это и является "официальной записью" для нашего use case.

---

## 7. How Telemost shows active speaker

### Active speaker detection

**Method:** MutationObserver на атрибуте `class` элемента `DIV.root_ypmDo`

**Speaking:** `DIV.root_ypmDo.rootStroke_Kb2PJ` (дополнительный класс `rootStroke_*` добавлен)  
**Not speaking:** `DIV.root_ypmDo` (только базовый класс)

### Observed markers

| Marker | Type | Selector/approach | Stability |
|--------|------|-------------------|-----------|
| `rootStroke_*` class on `root_ypmDo` | CSS class toggle | `classList.some(c => c.startsWith('rootStroke'))` | MEDIUM |

### Recommended detection code

```js
// In content script — watch for speaker changes
const observer = new MutationObserver((mutations) => {
  for (const m of mutations) {
    if (m.type !== 'attributes' || m.attributeName !== 'class') continue;
    const el = m.target;
    // Only care about participant tile roots
    if (!Array.from(el.classList).some(c => c.startsWith('root_y'))) continue;
    
    const wasSpeaking = (m.oldValue || '').split(' ').some(c => c.startsWith('rootStroke'));
    const isSpeaking  = Array.from(el.classList).some(c => c.startsWith('rootStroke'));
    
    if (isSpeaking && !wasSpeaking) {
      const name = getSpeakerName(el);
      // → speaker started
    } else if (!isSpeaking && wasSpeaking) {
      const name = getSpeakerName(el);
      // → speaker stopped
    }
  }
});

observer.observe(document.body, {
  attributes: true,
  subtree: true,
  attributeOldValue: true,
  attributeFilter: ['class']
});

function getSpeakerName(participantRootEl) {
  const nameEl = participantRootEl.querySelector('[class*="TextName"]');
  return nameEl?.textContent?.trim() ?? 'unknown';
}
```

### Speaker name extraction

- Name text in `SPAN[class*="TextName"]` inside `DIV.root_ypmDo`
- Self-view tile is identified by `selfView_*` class on the grid item container

---

## 8. Speaker change behavior

**Confirmed** — tested with 2 and 3 participants (Никита Кулаков, Диана Курзакова, maria kozunova).

### Speaker switch pattern

When speaker A → speaker B:
- `rootStroke_*` is **removed** from A's tile(s)
- `rootStroke_*` is **added** to B's tile(s)
- Transitions happen near-instantaneously (~millisecond gap, not overlapping)
- Short bursts (< 1s) are common — participants frequently get brief `START/STOP` pairs per sentence

### Overlap (simultaneous speech)

Not yet explicitly confirmed with two people talking at the same time, but `getCurrentSpeakers()` already handles it — the snapshot returns all tiles currently having `rootStroke_*`, so 2 simultaneous speakers = array of 2 names.

### Toggle speed

From MutationObserver log: class changes fire every ~1–2s per active speaker, with bursts of 4-6 toggles per short sentence. Fast enough that a naive 1-second poll would miss detail; MutationObserver is the right approach.

---

## 9. Multi-participant behavior

**Confirmed** — tested with 3 participants.

### Tile count per participant type

| Participant | DOM tiles | Reason |
|-------------|-----------|--------|
| Self (organizer) | 1 | Only in grid, no featured view |
| Featured speaker (large main view) | 2 | One in grid row + one in featured area |
| Non-featured other | 1 | Only in grid |

### Deduplication

The `getCurrentSpeakers()` function uses a `Set` keyed on display name. The featured speaker's 2 tiles fire 2 simultaneous MutationObserver events, but deduplication ensures only 1 entry is recorded.

### Participant name location

```
DIV.item_NZ2DW.newGridItem_X3tXt
  └─ .itemDevices_* (other participants)
  └─ .selfView_* (organizer self-view)
     └─ DIV.root_ypmDo [rootStroke_* when speaking]
          └─ ... → SPAN[class*="TextName"]  ← display name
```

Name is always in `SPAN[class*="TextName"]` inside the `root_ypmDo` element — same for all participant types.

---

## 10. Multi-tab behavior

**Confirmed** — tested with two simultaneous meetings.

| Tab | Meeting | Recording | Result |
|-----|---------|-----------|--------|
| 0 | `/j/18772634945549` | active, 3 participants | unaffected by Tab 1 actions |
| 1 | `/j/82606565348851` | start → stop | independent session |

- Each tab's DOM is fully isolated — no cross-tab state leakage
- Content script runs independently per tab
- Background service worker must use `tabId` as session key: `Map<tabId, TimelineSession>`
- Recording file downloads happen per-tab independently
- Meeting URL pattern: `https://telemost.yandex.ru/j/{14-digit-numeric-id}`

---

## 11. Failure behavior

**Partial — reload during recording confirmed.**

### Page reload during active recording

| Stage | What happens |
|-------|--------------|
| Recording active, user navigates away | `beforeunload` dialog fires (browser-native, empty message) |
| User accepts (confirms leave) | Page navigates → lands on pre-meeting lobby |
| Post-reload DOM state | `local-recording-stop-button` absent, 0 participant tiles |
| Recording file | **NOT downloaded** — recording data is lost |

```
Lobby shown after reload: "Вы подключаетесь к видеовстрече"
Button: "Продолжить в браузере"
```

The `beforeunload` guard is Telemost's own — the extension does NOT need to add one.

**Extension implication:** when the stop button disappears without a file download event, the session ended abnormally. The extension should mark the timeline as `terminated_abnormally` and not write a final file entry.

### Pending failure scenarios

- [ ] Close tab during recording — does partial `.webm` download happen?
- [ ] Network disconnect mid-recording
- [ ] Reconnect after network loss — new session or resumed?

---

## 12. Candidate selectors

### Recording state selectors

```js
// RECOMMENDED
const RECORDING_ACTIVE_SELECTOR = '[data-testid="local-recording-stop-button"]';
const RECORDING_START_SELECTOR  = '[data-testid="local-recording-start-button"]';

// FALLBACK
const RECORDING_ACTIVE_ARIA = 'button[aria-label="Остановить запись на компьютер"]';
```

### Active speaker selectors

```js
// Watch for class toggle on participant roots
const PARTICIPANT_ROOT_PREFIX = 'root_y';     // start of root_ypmDo (partial, hash-safe)
const SPEAKING_CLASS_PREFIX   = 'rootStroke'; // start of rootStroke_Kb2PJ

// Name element
const NAME_CLASS_PREFIX = 'TextName'; // start of TextName_BOaIg

// Self-view identifier
const SELF_VIEW_PREFIX = 'selfView'; // start of selfView_ahfAh
```

### All confirmed data-testid attributes

```
orb-global-bar                    — top navigation bar
create-call-button                — "Создать видеовстречу" on landing page
share-button                      — share meeting link
turn-off-mic-button               — mic ON state
turn-on-mic-button                — mic OFF state  
turn-on-camera-button             — camera OFF state
turn-off-camera-button            — camera ON state
hand-up-button                    — raise hand
start-demonstration-button        — screen share
participants-button               — participants panel
chat-alt-button                   — chat panel
local-recording-stop-button       — recording IS active
local-recording-start-button      — recording NOT active (in popup)
more-popup-alt-button             — "Ещё" menu button
end-call-alt-button               — exit meeting
```

---

## 13. Reliable markers

| Marker | Reason |
|--------|--------|
| `[data-testid="local-recording-stop-button"]` | data-testid = intentionally stable for testing |
| `button[aria-label="Остановить запись на компьютер"]` | aria-label = accessibility attribute, stable |
| `rootStroke_*` class prefix on `root_ypmDo` | Observed via MutationObserver, confirmed live |
| `[class*="TextName"]` inside participant root | CSS module, prefix is semantic |

---

## 14. Unreliable markers

| Marker | Why unreliable |
|--------|----------------|
| Full CSS class names (e.g. `rootStroke_Kb2PJ`) | Hash changes on Telemost CSS rebuild |
| Green border visual (rgb(51, 245, 131)) | Focus ring on "Ещё" button, not tile |
| `goloom_mid_audio` + `data-g_track_muted` | Correlating track to named participant is complex |
| Page title "Звонок в Яндекс Телемосте" | Not useful for state detection |

---

## 15. MVP limitations

- Speaker detection relies on CSS class prefix — if Telemost renames `rootStroke` prefix, detection breaks
- No speaker detection without DOM (participant not rendered in grid)
- Self-view handling needs clarification: does self speaking also show `rootStroke_*`?

---

## 16. Maintenance risks

1. **CSS rebuild** — class hashes change → use prefix matching, not exact class names
2. **data-testid removal** — unlikely but possible if Yandex cleans up test attributes
3. **Engine replacement** — Goloom engine replaced → DOM structure changes entirely
4. **Toolbar restructuring** — recording button moves location

---

## 17. Product recommendations

1. Use `[data-testid="local-recording-stop-button"]` presence check as the single source of truth for recording state.
2. Use MutationObserver on `[class*="root_y"]` elements watching for `rootStroke_*` class to detect active speaker.
3. Extract speaker name from `[class*="TextName"]` inside the same container.
4. Add a "refresh" check (polling every 5s) as fallback in case MutationObserver misses an event.
5. Log prefix-based class names rather than exact names to be resilient to CSS rebuilds.

---

## 18. Go / No-Go decision

**Decision: GO ✅**  
**Confirmed:** 2026-05-27

### All blockers resolved

| Blocker | Status |
|---------|--------|
| Active speaker detection for non-self participants | ✅ Confirmed (Диана Курзакова, maria kozunova) |
| Participant name extraction for non-self | ✅ Confirmed — `SPAN[class*="TextName"]` works for all |
| What happens at recording stop | ✅ Confirmed — immediate `.webm` file download via browser |
| Multi-tab behavior | ✅ Confirmed — fully independent per tab |

### Core signals summary

| Signal | Stability | Method |
|--------|-----------|--------|
| Recording active: `[data-testid="local-recording-stop-button"]` present | HIGH | DOM presence check |
| Recording stopped: button removed + `.webm` download | HIGH | DOM + browser download |
| Speaker speaking: `rootStroke_*` class on `[class*="root_y"]` element | MEDIUM | MutationObserver |
| Speaker name: `[class*="TextName"]` inside same element | MEDIUM | querySelector |
| Multi-tab isolation: `tabId` as session key | HIGH | Browser guarantee |
| Abnormal end: stop button removed without file download | MEDIUM | DOM observation |

### Why GO

1. **Recording detection is solid.** `data-testid` is intentional (not incidental) — Yandex tests use it. Extremely unlikely to be removed.
2. **Speaker detection is functional.** MutationObserver with class prefix matching is confirmed live with 2–3 participants over multiple real speech sessions.
3. **Multi-tab architecture is clear.** One session per `tabId` in background service worker. No shared state needed.
4. **Edge cases are understood.** Reload = abnormal end, no file. Normal stop = file download. Extension handles both.
5. **CSS hash risk is mitigated.** All selectors use prefix matching (`startsWith`), not exact class names.

### Remaining risk

- **CSS rebuild by Yandex** — `rootStroke_*` prefix could change. Mitigated by: monitoring, prefix-based detection, polling fallback every 5s.
- **data-testid cleanup** — unlikely. Mitigated by: aria-label fallback.
- **Two participants with identical display names** — known limitation, acceptable for MVP.
