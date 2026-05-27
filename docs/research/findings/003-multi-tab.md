# Finding 003: Multi-Tab Behavior

**Status:** [x] Confirmed  
**Researched:** 2026-05-27  
**Method:** Playwright MCP — two simultaneous meetings in two browser tabs

---

## Summary

Each Telemost meeting tab has **completely independent** recording state.  
Stopping recording in one tab has zero effect on other tabs.

---

## Test session

| Tab | Meeting URL | Start state | Action | End state |
|-----|-------------|-------------|--------|-----------|
| 0 | `.../j/18772634945549` | recording=true, 3 participants | none | recording=true ✅ |
| 1 | `.../j/82606565348851` | recording=false, 1 participant | start → stop | recording=false ✅ |

When recording stopped in Tab 1 → Tab 0 remained unaffected.

---

## Recording file format

When recording stops, the browser immediately triggers a file download:

```
Запись встречи DD.MM.YYYY HH-MM-SS - запись.webm
Example: Запись встречи 28.05.2026 00-36-27 - запись.webm
```

- Format: `.webm`
- Filename includes: date, time, "запись"
- Download is browser-native — no DOM event needed to detect it

---

## DOM isolation

Each tab's DOM is completely independent:
- `[data-testid="local-recording-stop-button"]` is per-tab
- `[class*="root_y"]` participant tiles are per-tab
- No shared DOM state between tabs

---

## Extension architecture implications

The content script runs independently in each tab.  
Each tab is its own **session** for the extension.

```
Tab 0: meeting A → content script A → timeline A → file A
Tab 1: meeting B → content script B → timeline B → file B
```

The background service worker needs to track sessions by `tabId`:

```js
// Background service worker state
const sessions = new Map(); // tabId → TimelineSession

// On message from content script:
chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab.id;
  // Each tabId gets its own independent session
});
```

## Meeting URL pattern

```
https://telemost.yandex.ru/j/{meeting-id}

meeting-id: numeric, 14 digits, e.g. 18772634945549
```

New meeting created via: `https://telemost.yandex.ru/browser-auto-create?from_passport=1`

---

## Confirmed behaviors

- [x] Tab recording state is independent (stop in one = no effect on other)
- [x] Recording file downloaded immediately on stop
- [x] File format: `.webm`, includes date/time
- [x] DOM is fully isolated per tab
- [x] New meeting creates a new unique URL/ID

---

## Pending edge cases

- [ ] Close tab during recording — does partial file download happen?
- [ ] Page reload during recording — does recording state recover?
- [ ] Two recordings stopped at same time — any interference?

---

## Risk of breakage

LOW for multi-tab. The isolation is a browser-level guarantee (separate DOM contexts per tab). No Telemost-specific risk here.
