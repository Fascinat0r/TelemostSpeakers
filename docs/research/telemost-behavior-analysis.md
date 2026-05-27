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

**Go / No-Go decision:** _Pending_ — нужны тесты со вторым участником.

---

## 2. Research goal

Понять, как Телемост отображает:
- Official recording state ✅ Исследовано
- Active speaker ✅ Исследовано (подтверждено для self-view)
- Participant list — частично
- Speaker change — нужен 2-й участник
- Recording end — нужно подтверждение
- Multi-participant behavior — нужен 2-й участник
- Multi-tab behavior — нужен второй meeting
- Page reload / reconnect behavior — нужен тест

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
- [x] Active speaker (self-view, с MutationObserver)
- [ ] 2-й участник в встрече
- [ ] Смена активного спикера
- [ ] Recording gate (только при официальной записи)
- [ ] Multiple tabs
- [ ] Edge cases (reload, network loss)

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

_Pending — needs 2nd participant._

Questions to answer:
- Is there overlap (both old and new speaker have `rootStroke_*` simultaneously)?
- How fast does the class toggle? (observed: appears near-instantaneous)
- What happens during simultaneous speech?

---

## 9. Multi-participant behavior

_Pending — needs 2nd participant._

---

## 10. Multi-tab behavior

_Pending — needs 2nd meeting._

---

## 11. Failure behavior

_Pending._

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

**Decision:** _Pending — requires confirmation with 2nd participant_

**Preliminary:** GO — the core signals are confirmed. Recording state via `data-testid` is solid. Active speaker via `rootStroke_*` class toggle is confirmed for self-view and is very likely to work for other participants.

**Remaining blockers before Go:**
- [ ] Confirm active speaker detection works for non-self participants
- [ ] Confirm participant name extraction for non-self
- [ ] Understand what happens at recording stop (file download, any DOM state)
- [ ] Confirm behavior in multi-tab scenario
