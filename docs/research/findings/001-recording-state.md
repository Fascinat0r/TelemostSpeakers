# Finding 001: Recording State Detection

**Status:** [x] Draft  [ ] Confirmed in build  
**Researched:** 2026-05-27  
**Method:** Playwright MCP DOM inspection + MutationObserver

---

## Observation

When recording is NOT active, the option "Записать на компьютер" appears in the "Ещё" popup menu.  
When recording IS active, a stop-recording button appears directly in the main bottom toolbar.

## DOM markers

### Recording ACTIVE

| Selector | Description | Stability |
|----------|-------------|-----------|
| `[data-testid="local-recording-stop-button"]` | Stop recording button appears in toolbar | HIGH — data-testid |
| `button[aria-label="Остановить запись на компьютер"]` | Same button by aria-label | HIGH — aria-label |
| `button[title="Остановить запись на компьютер"]` | Same button by title | HIGH |

**Recommended selector:** `document.querySelector('[data-testid="local-recording-stop-button"]')`  
If this element exists → recording is active.

### Recording NOT ACTIVE

| Selector | Description | Stability |
|----------|-------------|-----------|
| `[data-testid="local-recording-start-button"]` | Start recording option in "Ещё" menu | HIGH — data-testid |
| `[title="Записать на компьютер"]` | Same element by title | HIGH |

**Note:** The start button is only visible when the "Ещё" popup is open. It is NOT in the main toolbar.

## When recording starts

1. User clicks `[data-testid="more-popup-alt-button"]` (Ещё button).
2. Popup appears with `[data-testid="local-recording-start-button"]`.
3. User clicks it → `dialog` popup closes.
4. A new button with `data-testid="local-recording-stop-button"` appears in the main toolbar.
5. Button text: "Запись / Компьютер" with animated pulsing red circle SVG.

## When recording stops

1. `[data-testid="local-recording-stop-button"]` disappears from toolbar.
2. "Записать на компьютер" reappears in the "Ещё" menu.
3. Browser downloads the recorded file (native file download).

## Stop button structure (outerHTML excerpt)

```html
<button
  type="button"
  aria-label="Остановить запись на компьютер"
  data-testid="local-recording-stop-button"
  title="Остановить запись на компьютер"
  class="Orb-Button Orb-Button_size_lg Orb-Button_view_neutral important_EJt50 stopButton_vtn5n"
>
  <div class="Orb-Button-Content">
    <!-- Animated SVG: pulsing red circle fill="var(--color-mg-accent-alert)" -->
    <!-- Text: "Запись" + "Компьютер" -->
  </div>
</button>
```

## Selector detection code

```js
// Check if local recording is active
function isLocalRecordingActive() {
  return !!document.querySelector('[data-testid="local-recording-stop-button"]');
}
```

## All toolbar data-testid values (for reference)

```
share-button                    — share meeting link
turn-off-mic-button             — mic is ON (button to turn off)
turn-on-mic-button              — mic is OFF (button to turn on)
turn-on-camera-button           — camera is OFF (button to turn on)
turn-off-camera-button          — camera is ON (button to turn off)
hand-up-button                  — raise hand
start-demonstration-button      — screen share
participants-button             — open participants panel
chat-alt-button                 — open chat
local-recording-stop-button     — recording is ACTIVE (stop button)
local-recording-start-button    — recording is NOT active (start, in popup)
more-popup-alt-button           — open "Ещё" menu
end-call-alt-button             — exit meeting
```

## Edge cases

- Recording starts/stops only accessible to the meeting organizer (needs confirmation with non-organizer account).
- The stop button appears ONLY in toolbar (not in popup) — reliable change.
- File download happens after stop — not in the DOM, handled by browser.

## Risk of breakage

- `data-testid` attributes are the most stable. Yandex uses this pattern consistently.
- CSS class names (like `stopButton_vtn5n`) contain hashes — will break on re-deploy.
- `aria-label` in Russian — stable, unlikely to change casually.

## Recommendation

Use `[data-testid="local-recording-stop-button"]` as the primary recording state detector.  
Fallback: `button[aria-label="Остановить запись на компьютер"]`.

**Stability: HIGH** for data-testid approach.
